import { createHash } from "node:crypto";
import { Keenable } from "keenable";

export interface OfficialSourceSnapshot {
  url: string;
  title: string;
  content: string;
  contentHash: string;
  fetchedAt: string;
  requestId?: string;
  keyless: boolean;
  usage: unknown;
}

export function createKeenableClient(): Keenable {
  return new Keenable({
    apiKey: process.env.KEENABLE_API_KEY,
    timeoutMs: 30_000,
    maxRetries: 1,
  });
}

export async function fetchOfficialSource(url: string, signal?: AbortSignal): Promise<OfficialSourceSnapshot> {
  const client = createKeenableClient();
  const response = await client.fetch([url], {
    maxAgeHours: 0,
    maxChars: 50_000,
    timeoutMs: 30_000,
    maxRetries: 1,
    signal,
  });
  const page = response.results[0];

  if (!page || page.error) {
    throw new Error(`Keenable could not fetch ${url}`);
  }

  return {
    url: page.url,
    title: page.title,
    content: page.content,
    contentHash: createHash("sha256").update(page.content).digest("hex"),
    fetchedAt: new Date().toISOString(),
    requestId: response.requestId,
    keyless: client.keyless,
    usage: response.raw.usage ?? null,
  };
}
