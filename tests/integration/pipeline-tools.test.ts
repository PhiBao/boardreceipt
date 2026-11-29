import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { database } from "@/db/client";
import { migrateDatabase } from "@/db/migrate";
import { verifyPipelineEvidence } from "@/core/pipeline/verify";
import { verifyVendor } from "@/core/vendors/verify";
import { ensureRulesSeeded } from "../../worker/src/law-monitor";

const associationId = `pipeline-tools-${randomUUID().slice(0, 8)}`;
const vendorId = `pipeline-tools-vendor-${randomUUID().slice(0, 8)}`;
const previousDemoMode = process.env.DEMO_MODE;
const previousTregKey = process.env.TREG_API_KEY;
const previousTregToken = process.env.TREG_TOKEN;
const previousSolariKey = process.env.SOLARI_API_KEY;

beforeAll(async () => {
  await migrateDatabase();
  await ensureRulesSeeded();
  await database.query(
    "INSERT INTO associations (id,name,parcel_count,annual_budget_cents) VALUES ($1,'Pipeline Tools HOA',100,1000000)",
    [associationId],
  );
  await database.query(
    "INSERT INTO vendors (id,association_id,legal_name,domain) VALUES ($1,$2,'Fictional Tools Vendor','tools.example')",
    [vendorId, associationId],
  );
  delete process.env.TREG_API_KEY;
  delete process.env.TREG_TOKEN;
  delete process.env.SOLARI_API_KEY;
});

afterAll(async () => {
  if (previousDemoMode === undefined) delete process.env.DEMO_MODE;
  else process.env.DEMO_MODE = previousDemoMode;
  if (previousTregKey === undefined) delete process.env.TREG_API_KEY;
  else process.env.TREG_API_KEY = previousTregKey;
  if (previousTregToken === undefined) delete process.env.TREG_TOKEN;
  else process.env.TREG_TOKEN = previousTregToken;
  if (previousSolariKey === undefined) delete process.env.SOLARI_API_KEY;
  else process.env.SOLARI_API_KEY = previousSolariKey;
  // Audit rows are append-only, so the isolated association is retained.
  await database.end();
});

describe("pipeline verification tools", () => {
  it("labels no-key historical receipts as replay and blocks live release", async () => {
    process.env.DEMO_MODE = "0";
    const result = await verifyPipelineEvidence({
      associationId,
      runId: `verify-live-${randomUUID()}`,
      vendorId,
      legalName: "Fictional Tools Vendor",
      domain: "tools.example",
    });
    expect(result.mode).toBe("replay");
    expect(result.ok).toBe(false);
    expect(result.missing).toContain("Vendor-matched live verification receipt");
    const receipts = await database.query(
      "SELECT provider,metadata FROM connector_receipts WHERE association_id=$1 ORDER BY provider",
      [associationId],
    );
    expect(receipts.rows).toHaveLength(2);
    expect(receipts.rows.every((row) => row.metadata.mode === "replay" && row.metadata.vendorMatched === false)).toBe(true);
  });

  it("allows labeled replay in demo mode without claiming vendor verification", async () => {
    process.env.DEMO_MODE = "1";
    const result = await verifyPipelineEvidence({
      associationId,
      runId: `verify-demo-${randomUUID()}`,
      vendorId,
      legalName: "Fictional Tools Vendor",
      domain: "tools.example",
    });
    expect(result).toMatchObject({ ok: true, mode: "replay", missing: [] });
  });

  it("blocks release when the law monitor has an open review task", async () => {
    process.env.DEMO_MODE = "1";
    await database.query(
      `INSERT INTO review_tasks (id,association_id,rule_id,rule_version,previous_hash,observed_hash,source_url,status)
       VALUES ($1,$2,'florida.720.3055.written_contract','2026-720.3055',$3,$4,'https://flsenate.gov/Laws/Statutes/2026/0720.3055','open')
       ON CONFLICT (association_id,rule_id,rule_version,observed_hash) DO NOTHING`,
      [randomUUID(), associationId, "a".repeat(64), "b".repeat(64)],
    );
    const result = await verifyPipelineEvidence({
      associationId,
      runId: `verify-stale-${randomUUID()}`,
      vendorId,
      legalName: "Fictional Tools Vendor",
      domain: "tools.example",
    });
    expect(result.ok).toBe(false);
    expect(result.missing.some((item) => item.includes("law-monitor review task"))).toBe(true);
  });

  it("rethrows cancellation instead of recording a provider outage", async () => {
    const controller = new AbortController();
    const pending = verifyVendor({
      associationId,
      vendorId,
      legalName: "Fictional Tools Vendor",
      domain: "tools.example",
      signal: controller.signal,
      dependencies: {
        enrich: async (_domain, options) => new Promise((_resolve, reject) => {
          options?.signal?.addEventListener("abort", () => reject(options.signal?.reason), { once: true });
        }),
        search: async () => { throw new Error("Search should not run after cancellation."); },
        browse: async () => { throw new Error("Browser should not run after cancellation."); },
      },
    });
    controller.abort();
    await expect(pending).rejects.toThrow();
  });
});
