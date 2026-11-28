import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { Solari, SolariError, type BrowserSession } from "@solarisdk/browser";

const allowedRootDomains = ["flsenate.gov", "sunbiz.org", "myfloridalicense.com"];

function isAllowedHostname(hostname: string): boolean {
  return allowedRootDomains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
}

export function assertAllowlistedSolariUrl(raw: string): URL {
  const url = new URL(raw);
  if (url.protocol !== "https:" || !isAllowedHostname(url.hostname)) {
    throw new Error("Solari navigation is restricted to allowlisted official Florida public-record websites.");
  }
  return url;
}

export function createSolariClient(): Solari {
  const apiKey = process.env.SOLARI_API_KEY;
  if (!apiKey) throw new Error("SOLARI_API_KEY is required for browser verification.");
  return new Solari({ apiKey, baseUrl: "https://api.getsolari.com", maxAttempts: 2, timeoutMs: 90_000 });
}

export interface SolariCapture {
  sessionId: string;
  url: string;
  title: string;
  text: string;
  contentHash: string;
  capturedAt: string;
  browserVersion: string;
  recordingEnabled: boolean;
  stealthEnabled: boolean;
  egress: { country?: string; tier?: string; timezoneId?: string } | null;
  released: boolean;
  replay: {
    available: boolean;
    expiresInSeconds?: number;
    contentEncoding?: string;
    limitation?: string;
  };
}

async function replayFor(client: Solari, sessionId: string): Promise<SolariCapture["replay"]> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const replay = await client.sessions.getReplayUrl(sessionId);
      return { available: true, expiresInSeconds: replay.expiresInSeconds, contentEncoding: replay.contentEncoding };
    } catch (error) {
      if (error instanceof SolariError && (error.status === 402 || error.code === "FeatureRequiresPlan")) {
        return { available: false, limitation: "Session recording requires a paid Solari plan." };
      }
      if (attempt === 4) {
        return {
          available: false,
          limitation: error instanceof SolariError
            ? `Solari replay unavailable (${error.code ?? `http_${error.status ?? "unknown"}`}).`
            : "Replay was not available.",
        };
      }
      await sleep(1_000);
    }
  }
  return { available: false, limitation: "Replay was not available." };
}

export async function captureSolariPage(rawUrl: string): Promise<SolariCapture> {
  const url = assertAllowlistedSolariUrl(rawUrl);
  const client = createSolariClient();
  let browser: BrowserSession | undefined;
  let recordingEnabled = true;
  let stealthEnabled = true;
  let released = false;

  try {
    try {
      browser = await client.launch({ recording: true, stealth: true, proxy: "us" });
    } catch (error) {
      if (!(error instanceof SolariError) || (error.status !== 402 && error.code !== "FeatureRequiresPlan")) throw error;
      recordingEnabled = false;
      stealthEnabled = false;
      browser = await client.launch();
    }

    const page = await browser.newPage();
    await page.route("**/*", async (route) => {
      const hostname = new URL(route.request().url()).hostname;
      if (isAllowedHostname(hostname)) await route.continue();
      else await route.abort();
    });
    let title = "";
    let finalUrl = url.href;
    let text = "";
    for (let attempt = 0; attempt < 2; attempt += 1) {
      if (attempt === 0) await page.goto(url.href, { waitUntil: "commit", timeout: 45_000 });
      else {
        await sleep(1_000);
        await page.reload({ waitUntil: "commit", timeout: 45_000 });
      }
      await page.waitForSelector("body", { timeout: 30_000 });
      title = await page.title();
      finalUrl = page.url();
      text = (await page.locator("body").innerText()).slice(0, 50_000);
      if (title && text.length > 1_000) break;
    }
    if (!title || text.length <= 1_000) throw new Error("Solari returned an empty or challenge page.");
    const sessionId = browser.id;
    const browserVersion = browser.version();
    const egress = browser.proxy ? {
      country: browser.proxy.country,
      tier: browser.proxy.tier,
      timezoneId: browser.proxy.timezoneId,
    } : null;
    await browser.close();
    browser = undefined;
    await client.sessions.releaseAndWait(sessionId);
    released = true;
    const session = await client.sessions.get(sessionId);
    if (session.status !== "released") throw new Error(`Solari session was not released: ${session.status}`);
    const replay = recordingEnabled ? await replayFor(client, sessionId) : {
      available: false,
      limitation: "Session recording requires a paid Solari plan.",
    };

    return {
      sessionId,
      url: finalUrl,
      title,
      text,
      contentHash: createHash("sha256").update(text).digest("hex"),
      capturedAt: new Date().toISOString(),
      browserVersion,
      recordingEnabled,
      stealthEnabled,
      egress,
      released,
      replay,
    };
  } finally {
    if (browser) {
      await browser.close().catch(() => undefined);
    }
    await client.close();
  }
}
