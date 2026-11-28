import { randomUUID } from "node:crypto";
import { database } from "@/db/client";
import { appendAuditEvent } from "@/core/audit/log";
import { floridaRules, section720303, section7203055 } from "@/core/rules";
import { fetchOfficialSource, type OfficialSourceSnapshot } from "@/connectors/keenable/client";

export interface LawMonitorResult {
  stopped: boolean;
  checkedUrls: number;
  changedRules: number;
  reviewTasks: number;
  errors: { url: string; message: string }[];
}

export async function ensureRulesSeeded(): Promise<void> {
  for (const rule of floridaRules) {
    const section = rule.id.startsWith("florida.720.303") ? section720303 : section7203055;
    await database.query(
      `INSERT INTO rules (id, jurisdiction, source_url, source_snapshot_hash, version, description, parameters, active)
       VALUES ($1,'FL',$2,$3,$4,$5,$6,true)
       ON CONFLICT (id, version) DO NOTHING`,
      [rule.id, section.sourceUrl, section.snapshotHash, rule.version, rule.id, {}],
    );
  }
}

export async function runLawMonitorCycle(input: {
  signal: AbortSignal;
  fetchSnapshot?: (url: string, signal: AbortSignal) => Promise<OfficialSourceSnapshot>;
}): Promise<LawMonitorResult> {
  const result: LawMonitorResult = { stopped: false, checkedUrls: 0, changedRules: 0, reviewTasks: 0, errors: [] };
  if (input.signal.aborted) return { ...result, stopped: true };
  await ensureRulesSeeded();

  const rules = await database.query(
    `SELECT id, version, source_url, source_snapshot_hash FROM rules
     WHERE active=true ORDER BY source_url, id`,
  );
  const byUrl = new Map<string, { id: string; version: string; sourceSnapshotHash: string }[]>();
  for (const rule of rules.rows) {
    const group = byUrl.get(rule.source_url) ?? [];
    group.push({
      id: rule.id,
      version: rule.version,
      sourceSnapshotHash: rule.source_snapshot_hash,
    });
    byUrl.set(rule.source_url, group);
  }

  const fetchSnapshot = input.fetchSnapshot ?? fetchOfficialSource;
  for (const [url, urlRules] of byUrl) {
    if (input.signal.aborted) return { ...result, stopped: true };
    result.checkedUrls += 1;
    let snapshot: OfficialSourceSnapshot;
    try {
      snapshot = await fetchSnapshot(url, input.signal);
    } catch (error) {
      result.errors.push({ url, message: error instanceof Error ? error.message : "Snapshot fetch failed." });
      continue;
    }

    const previousHashes = new Set(urlRules.map((rule) => rule.sourceSnapshotHash));
    if (previousHashes.size === 1 && previousHashes.has(snapshot.contentHash)) continue;

    const client = await database.connect();
    const auditInputs: { associationId: string; ruleId: string; taskId: string }[] = [];
    try {
      await client.query("BEGIN");
      const invalidated = await client.query(
        `UPDATE rules SET active=false
         WHERE source_url=$1 AND source_snapshot_hash=ANY($2::text[]) AND active=true
         RETURNING id, version, source_snapshot_hash`,
        [url, [...previousHashes]],
      );
      const associations = await client.query("SELECT id FROM associations WHERE status='active' ORDER BY id");
      for (const association of associations.rows) {
        for (const rule of invalidated.rows) {
          const documentId = randomUUID();
          const taskId = randomUUID();
          await client.query(
            `INSERT INTO documents (id, association_id, kind, file_name, mime_type, sha256, storage_key, source_url, text)
             VALUES ($1,$2,'statute',$3,'text/markdown',$4,$5,$6,$7)`,
            [documentId, association.id, `statute-${rule.id}-${snapshot.contentHash.slice(0, 12)}.md`,
              snapshot.contentHash, `db:${documentId}`, url, snapshot.content],
          );
          const task = await client.query(
            `INSERT INTO review_tasks (id, association_id, rule_id, rule_version, previous_hash,
                                       observed_hash, source_url, status)
             VALUES ($1,$2,$3,$4,$5,$6,$7,'open')
             ON CONFLICT (association_id, rule_id, rule_version, observed_hash) DO NOTHING
             RETURNING id`,
            [taskId, association.id, rule.id, rule.version, rule.source_snapshot_hash, snapshot.contentHash, url],
          );
          if (task.rows[0]) {
            result.reviewTasks += 1;
            auditInputs.push({ associationId: association.id, ruleId: rule.id, taskId });
          }
        }
      }
      await client.query("COMMIT");
      result.changedRules += invalidated.rowCount ?? 0;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }

    for (const audit of auditInputs) {
      await appendAuditEvent({
        associationId: audit.associationId,
        actorType: "system",
        actorId: "law-monitor",
        type: "law.source.changed",
        inputRefs: [audit.ruleId],
        outputRef: audit.taskId,
        tool: "keenable",
        costMicro: 0,
      });
    }
  }

  return result;
}
