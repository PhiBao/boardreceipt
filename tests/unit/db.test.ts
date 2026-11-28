import { describe, expect, it } from "vitest";
import { database } from "@/db/client";

describe("database", () => {
  it("migrates the core schema and enforces append-only audit events", async () => {
    const associationId = `db-test-${Date.now()}`;
    const client = await database.connect();

    try {
      await client.query("BEGIN");
      await client.query(
        `INSERT INTO associations (id, name, parcel_count, annual_budget_cents)
         VALUES ($1, 'Database Test HOA', 10, 100000)`,
        [associationId],
      );
      await client.query(
        `INSERT INTO audit_events (id, association_id, actor_type, actor_id, type, hash)
         VALUES ($1, $2, 'system', 'db-test', 'test.event', $3)`,
        [`audit-${Date.now()}`, associationId, "a".repeat(64)],
      );

      await expect(
        client.query(`UPDATE audit_events SET type = 'tampered' WHERE association_id = $1`, [associationId]),
      ).rejects.toThrow("append-only");
      await client.query("ROLLBACK");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  });
});
