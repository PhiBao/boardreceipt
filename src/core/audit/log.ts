import { randomUUID } from "node:crypto";
import { database } from "@/db/client";
import { auditEventSchema, type AuditEvent } from "@/core/contracts";
import { computeAuditHash } from "./hash";

export type NewAuditEvent = Omit<AuditEvent, "id" | "occurredAt" | "previousHash" | "hash">;

export async function appendAuditEvent(input: NewAuditEvent): Promise<AuditEvent> {
  const client = await database.connect();

  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [input.associationId]);

    const previous = await client.query(
      `SELECT hash FROM audit_events
       WHERE association_id = $1
       ORDER BY occurred_at DESC, id DESC
       LIMIT 1`,
      [input.associationId],
    );
    const previousHash = previous.rows[0]?.hash as string | undefined;

    const base = {
      ...input,
      id: randomUUID(),
      occurredAt: new Date().toISOString(),
      previousHash,
    };
    const event = auditEventSchema.parse({
      ...base,
      hash: computeAuditHash(base, previousHash),
    });

    await client.query(
      `INSERT INTO audit_events
       (id, association_id, run_id, actor_type, actor_id, type, occurred_at,
        input_refs, decision_id, tool, output_ref, cost_micro, previous_hash, hash)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
      [
        event.id,
        event.associationId,
        event.runId ?? null,
        event.actorType,
        event.actorId,
        event.type,
        event.occurredAt,
        JSON.stringify(event.inputRefs),
        event.decisionId ?? null,
        event.tool ?? null,
        event.outputRef ?? null,
        event.costMicro,
        event.previousHash ?? null,
        event.hash,
      ],
    );

    await client.query("COMMIT");
    return event;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
