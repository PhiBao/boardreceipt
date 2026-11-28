export {};

try {
  process.loadEnvFile();
} catch {
  // Process environment is used when no .env file exists.
}

const { mkdir, writeFile } = await import("node:fs/promises");
const path = await import("node:path");
const { companyEnrich, TregError, webSearch } = await import("../src/connectors/treg/client.ts");

const idempotencyKey = crypto.randomUUID();
const company = await companyEnrich("stripe.com", { idempotencyKey, maxCostUsd: "0.10" });
const replay = await companyEnrich("stripe.com", { idempotencyKey, maxCostUsd: "0.10" });
const search = await webSearch("site:flsenate.gov 720.3055 contracts products services bids", { maxCostUsd: "0.10" });
let capRefusal: { status: number; code: string } | undefined;
try {
  await companyEnrich("stripe.com", { maxCostUsd: "0.000001" });
} catch (error) {
  if (!(error instanceof TregError) || error.code !== "route_max_cost") throw error;
  capRefusal = { status: error.status, code: error.code };
}

if (!company.callId || !search.callId) throw new Error("Treg did not return call IDs.");
if (!replay.replayed || replay.costMicro !== 0 || replay.originalCostMicro === undefined) {
  throw new Error("Treg idempotent replay was not confirmed.");
}
if (!capRefusal) throw new Error("Treg cost-cap refusal was not confirmed.");
const companyBody = company.body as { name?: string; domain?: string; website?: string; industry?: string };
if (companyBody.domain !== "stripe.com") throw new Error("Treg company enrichment returned the wrong domain.");
const searchBody = search.body as { output?: { results?: { title?: string; url?: string }[] }; _treg?: { served_by?: string } };
const results = searchBody.output?.results ?? [];
if (results.length === 0) throw new Error("Treg web search returned no public evidence.");

const receiptMeta = (receipt: typeof company) => ({
  endpoint: receipt.endpoint,
  status: receipt.status,
  callId: receipt.callId,
  costMicro: receipt.costMicro,
  originalCostMicro: receipt.originalCostMicro,
  replayed: receipt.replayed,
  servedBy: receipt.servedBy,
});

const report = {
  verifiedAt: new Date().toISOString(),
  provider: "treg",
  org: process.env.TREG_ORG_ID,
  company: {
    receipt: receiptMeta(company),
    summary: { name: companyBody.name, domain: companyBody.domain, website: companyBody.website, industry: companyBody.industry },
  },
  idempotentReplay: { receipt: receiptMeta(replay), confirmed: replay.replayed },
  webSearch: {
    receipt: receiptMeta(search),
    servedBy: search.servedBy ?? searchBody._treg?.served_by,
    results: results.slice(0, 5).map((result) => ({ title: result.title, url: result.url })),
  },
  capRefusal,
  totalCostMicro: (company.costMicro ?? 0) + (replay.costMicro ?? 0) + (search.costMicro ?? 0),
};
const directory = path.join(process.cwd(), "docs", "spikes");
await mkdir(directory, { recursive: true });
await writeFile(path.join(directory, "treg.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({
  verified: true,
  companyCallId: company.callId,
  companyCostMicro: company.costMicro,
  replayCallId: replay.callId,
  replayCostMicro: replay.costMicro,
  originalCostMicro: replay.originalCostMicro,
  searchCallId: search.callId,
  searchCostMicro: search.costMicro,
  searchResults: results.length,
  capRefusal,
  totalCostMicro: report.totalCostMicro,
}, null, 2));
