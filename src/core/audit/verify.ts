import { database } from "@/db/client";
import { auditEventSchema, type AuditEvent } from "@/core/contracts";
import { computeAuditHash } from "./hash";

export interface AuditVerification {
  associationId: string;
  valid: boolean;
  count: number;
  brokenAt?: string;
}

export function verifyEventSequence(events: AuditEvent[]): AuditVerification {
  let previousHash: string | undefined;

  for (const event of events) {
    const parsed = auditEventSchema.parse(event);
    const { hash, ...unsigned } = parsed;
    const expected = computeAuditHash(unsigned, previousHash);
    if (parsed.previousHash !== previousHash || hash !== expected) {
      return {
        associationId: parsed.associationId,
        valid: false,
        count: events.length,
        brokenAt: parsed.id,
      };
    }
    previousHash = parsed.hash;
  }

  return {
    associationId: events[0]?.associationId ?? "",
    valid: true,
    count: events.length,
  };
}

export async function verifyAuditChain(associationId: string): Promise<AuditVerification> {
  const result = await database.query(
    `SELECT id, association_id, run_id, actor_type, actor_id, type, occurred_at,
            input_refs, decision_id, tool, output_ref, cost_micro, metadata, previous_hash, hash
     FROM audit_events
     WHERE association_id = $1
     ORDER BY occurred_at ASC, id ASC`,
    [associationId],
  );

  const events = result.rows.map((row) => auditEventSchema.parse({
    id: row.id,
    associationId: row.association_id,
    runId: row.run_id ?? undefined,
    actorType: row.actor_type,
    actorId: row.actor_id,
    type: row.type,
    occurredAt: new Date(row.occurred_at).toISOString(),
    inputRefs: row.input_refs,
    decisionId: row.decision_id ?? undefined,
    tool: row.tool ?? undefined,
    outputRef: row.output_ref ?? undefined,
    costMicro: Number(row.cost_micro),
    metadata: row.metadata && Object.keys(row.metadata).length > 0 ? row.metadata : undefined,
    previousHash: row.previous_hash ?? undefined,
    hash: row.hash,
  }));

  return verifyEventSequence(events);
}
