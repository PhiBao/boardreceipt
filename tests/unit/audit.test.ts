import { describe, expect, it } from "vitest";
import type { AuditEvent } from "@/core/contracts";
import { database } from "@/db/client";
import { computeAuditHash } from "@/core/audit/hash";
import { appendAuditEvent } from "@/core/audit/log";
import { verifyAuditChain, verifyEventSequence } from "@/core/audit/verify";

function event(id: string, previousHash?: string): AuditEvent {
  const base = {
    id,
    associationId: "assoc-1",
    actorType: "system" as const,
    actorId: "test",
    type: "test.event",
    occurredAt: "2026-11-28T00:00:00Z",
    inputRefs: [],
    costMicro: 0,
    previousHash,
  };
  return { ...base, hash: computeAuditHash(base, previousHash) };
}

describe("audit hash chain", () => {
  it("accepts an empty chain", () => {
    expect(verifyEventSequence([]).valid).toBe(true);
  });

  it("verifies a valid chain", () => {
    const first = event("event-1");
    const second = event("event-2", first.hash);
    expect(verifyEventSequence([first, second])).toMatchObject({ valid: true, count: 2 });
  });

  it("includes structured metadata in the hash and detects metadata tampering", () => {
    const base = {
      id: "event-metadata",
      associationId: "assoc-1",
      actorType: "agent" as const,
      actorId: "boardreceipt",
      type: "tool.returned",
      occurredAt: "2026-11-28T00:00:00Z",
      inputRefs: [],
      tool: "demo.extract",
      costMicro: 0,
      metadata: { status: "success", durationMs: 12, summary: "Three facts returned." },
    };
    const event = { ...base, hash: computeAuditHash(base) };
    expect(verifyEventSequence([event]).valid).toBe(true);
    expect(verifyEventSequence([{ ...event, metadata: { ...event.metadata, status: "failure" } }]).valid).toBe(false);
  });

  it("detects tampering", () => {
    const first = event("event-1");
    const second = event("event-2", first.hash);
    const tampered = { ...second, type: "tampered" };
    expect(verifyEventSequence([first, tampered])).toMatchObject({
      valid: false,
      brokenAt: "event-2",
    });
  });

  it("appends and verifies a database chain", async () => {
    const associationId = `audit-test-${Date.now()}`;
    await database.query(
      `INSERT INTO associations (id, name, parcel_count, annual_budget_cents)
       VALUES ($1, 'Audit Test HOA', 10, 100000)`,
      [associationId],
    );

    await appendAuditEvent({
      associationId,
      actorType: "system",
      actorId: "test",
      type: "run.started",
      inputRefs: ["run-1"],
      costMicro: 0,
    });
    await appendAuditEvent({
      associationId,
      actorType: "agent",
      actorId: "boardreceipt",
      type: "decision.held",
      inputRefs: ["invoice-1"],
      costMicro: 12,
    });

    expect(await verifyAuditChain(associationId)).toMatchObject({ valid: true, count: 2 });
  });
});
