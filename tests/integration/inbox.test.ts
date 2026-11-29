import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { database } from "@/db/client";
import { migrateDatabase } from "@/db/migrate";
import { enqueueInboxDocument } from "@/core/inbox/store";
import { putStorageObject } from "@/storage";
import { runInboxCycle } from "../../worker/src/inbox";

const suffix = randomUUID().slice(0, 8);
const associationId = `inbox-test-${suffix}`;
process.env.DEMO_MODE = "1";

beforeAll(async () => {
  await migrateDatabase();
  await database.query(
    "INSERT INTO associations (id,name,parcel_count,annual_budget_cents) VALUES ($1,'Inbox Test HOA',100,1000000)",
    [associationId],
  );
});

afterAll(async () => {
  // Audit rows are append-only, so the isolated association is retained.
  await database.end();
});

describe("association inbox", () => {
  it("claims a dropped object once and creates an unattended inbox run", { timeout: 20_000 }, async () => {
    const bytes = new TextEncoder().encode("Fictional out-of-scope note.\n");
    const first = await enqueueInboxDocument({
      associationId,
      fileName: "note.txt",
      mimeType: "text/plain",
      bytes,
    });
    const replay = await enqueueInboxDocument({
      associationId,
      fileName: "note.txt",
      mimeType: "text/plain",
      bytes,
    });
    expect(replay.duplicate).toBe(true);
    expect(replay.item.id).toBe(first.item.id);
    expect(replay.item.runId).toBe(first.item.runId);

    await runInboxCycle({ signal: new AbortController().signal, limit: 20 });
    await expect.poll(async () => {
      const item = await database.query("SELECT status FROM inbox_items WHERE id=$1", [first.item.id]);
      return item.rows[0]?.status;
    }, { timeout: 20_000 }).toBe("completed");
    const item = await database.query("SELECT * FROM inbox_items WHERE id=$1", [first.item.id]);
    expect(item.rows[0]?.status).toBe("completed");
    const run = await database.query("SELECT trigger,state FROM runs WHERE id=$1", [first.item.runId]);
    expect(run.rows[0]).toMatchObject({ trigger: "inbox", state: "completed" });
  });

  it("discovers a file dropped under the association inbox prefix", { timeout: 20_000 }, async () => {
    const key = `${associationId}/inbox/dropped.txt`;
    await putStorageObject(key, new TextEncoder().encode("Fictional dropped document.\n"));
    await runInboxCycle({ signal: new AbortController().signal, limit: 20 });
    await expect.poll(async () => {
      const item = await database.query("SELECT status FROM inbox_items WHERE association_id=$1 AND source_key=$2", [associationId, key]);
      return item.rows[0]?.status;
    }, { timeout: 20_000 }).toBe("completed");
    const item = await database.query("SELECT * FROM inbox_items WHERE association_id=$1 AND source_key=$2", [associationId, key]);
    expect(item.rows[0]).toMatchObject({ status: "completed", source_key: key });
  });
});
