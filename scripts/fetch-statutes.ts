import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fetchOfficialSource } from "../src/connectors/keenable/client.ts";

const sources = [
  ["720.303", "https://flsenate.gov/Laws/Statutes/2026/720.303"],
  ["720.3055", "https://flsenate.gov/Laws/Statutes/2026/0720.3055"],
] as const;

const directory = path.join(process.cwd(), "fixtures", "demo", "statutes");
await mkdir(directory, { recursive: true });

for (const [section, url] of sources) {
  const snapshot = await fetchOfficialSource(url);
  await writeFile(path.join(directory, `${section}.md`), snapshot.content);
  console.log(`${section}: ${snapshot.contentHash} ${snapshot.url}`);
}
