import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createKeenableClient, fetchOfficialSource } from "../src/connectors/keenable/client.ts";

const client = createKeenableClient();
const search = await client.search("site:flsenate.gov 720.3055 contracts products services bids", {
  site: "flsenate.gov",
  maxResults: 5,
  mode: "realtime",
  timeoutMs: 30_000,
  maxRetries: 1,
});

const official = search.results.find((result) => result.url.includes("720.3055"));
if (!official) {
  throw new Error("Official Florida 720.3055 page was not found");
}

const snapshot = await fetchOfficialSource(official.url);
await mkdir(path.join(process.cwd(), "docs", "spikes"), { recursive: true });
await writeFile(
  path.join(process.cwd(), "docs", "spikes", "keenable-snapshot.json"),
  `${JSON.stringify({ searchRequestId: search.requestId, snapshot }, null, 2)}\n`,
);

console.log(JSON.stringify({
  url: snapshot.url,
  title: snapshot.title,
  contentHash: snapshot.contentHash,
  fetchedAt: snapshot.fetchedAt,
  requestId: snapshot.requestId,
  keyless: snapshot.keyless,
  usage: snapshot.usage,
}, null, 2));
