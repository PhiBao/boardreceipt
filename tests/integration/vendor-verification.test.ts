import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { database } from "@/db/client";
import { migrateDatabase } from "@/db/migrate";
import { verifyVendor } from "@/core/vendors/verify";

try {
  process.loadEnvFile();
} catch {
  // Live sponsor tests skip when no local environment file exists.
}

const suffix = `${Date.now()}-${randomUUID().slice(0, 8)}`;
const associationId = `vendor-verification-${suffix}`;
const live = Boolean(process.env.TREG_API_KEY ?? process.env.TREG_TOKEN) && Boolean(process.env.SOLARI_API_KEY);

beforeAll(async () => {
  await migrateDatabase();
  await database.query(
    `INSERT INTO associations (id, name, parcel_count, annual_budget_cents) VALUES ($1,'Vendor Verification Test',10,100000)`,
    [associationId],
  );
});

afterAll(async () => {
  await database.end();
});

async function vendor(id: string, legalName: string, domain: string): Promise<void> {
  await database.query(
    `INSERT INTO vendors (id, association_id, legal_name, domain, license_status, source_evidence_ids)
     VALUES ($1,$2,$3,$4,'unknown','[]')`,
    [id, associationId, legalName, domain],
  );
}

describe.runIf(live)("live vendor verification", () => {
  it("stores sourced receipts and fails closed on a browser outage without claiming license verification", async () => {
    const vendorId = `vendor-stripe-${suffix}`;
    await vendor(vendorId, "Stripe", "stripe.com");
    const result = await verifyVendor({ associationId, vendorId, legalName: "Stripe", domain: "stripe.com" });

    expect(["complete", "incomplete"]).toContain(result.status);
    expect(result.identity).toBe("matched");
    expect(result.licenseStatus).toBe("unknown");
    expect(result.sources.length).toBeGreaterThan(0);
    expect(result.receipts.some((receipt) => receipt.provider === "treg" && receipt.callId)).toBe(true);
    expect(result.receipts.some((receipt) => receipt.provider === "solari" && (
      receipt.metadata.released === true || receipt.metadata.outcome === "browser_outage"
    ))).toBe(true);

    const stored = await database.query(
      `SELECT provider, call_id, cost_micro, metadata FROM connector_receipts
       WHERE association_id=$1 ORDER BY occurred_at`,
      [associationId],
    );
    expect(stored.rows.some((row) => row.provider === "treg" && row.call_id)).toBe(true);
    expect(stored.rows.some((row) => row.provider === "solari" && (
      row.metadata.released === true || row.metadata.outcome === "browser_outage"
    ))).toBe(true);
    const record = await database.query("SELECT license_status, source_evidence_ids FROM vendors WHERE id=$1", [vendorId]);
    expect(record.rows[0].license_status).toBe("unknown");
    expect(record.rows[0].source_evidence_ids.length).toBeGreaterThan(0);
  }, 120_000);
});

describe("vendor verification outage", () => {
  it("fails closed and records an incomplete result", async () => {
    const vendorId = `vendor-outage-${suffix}`;
    await vendor(vendorId, "Fictional Landscape", "fictional.example");
    const result = await verifyVendor({
      associationId,
      vendorId,
      legalName: "Fictional Landscape",
      domain: "fictional.example",
      dependencies: {
        enrich: async () => { throw new Error("Simulated Treg outage"); },
        search: async () => { throw new Error("Simulated Treg outage"); },
        browse: async () => { throw new Error("Simulated Solari outage"); },
      },
    });
    expect(result.status).toBe("incomplete");
    expect(result.identity).toBe("unknown");
    expect(result.licenseStatus).toBe("unknown");
    expect(result.sources).toEqual([]);
    expect(result.receipts).toHaveLength(1);
    expect(result.receipts[0]).toMatchObject({ provider: "treg", status: "failure" });
    expect(result.missingArtifacts).toContain("Treg company enrichment receipt");
  });
});
