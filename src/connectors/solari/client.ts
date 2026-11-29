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

function abortable<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  signal.throwIfAborted();
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(signal.reason ?? new Error("Solari operation aborted."));
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener("abort", onAbort));
  });
}

async function replayFor(client: Solari, sessionId: string, signal?: AbortSignal): Promise<SolariCapture["replay"]> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const replay = await abortable(client.sessions.getReplayUrl(sessionId), signal);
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
      await sleep(1_000, undefined, { signal });
    }
  }
  return { available: false, limitation: "Replay was not available." };
}

export async function captureSolariPage(rawUrl: string, signal?: AbortSignal): Promise<SolariCapture> {
  signal?.throwIfAborted();
  const url = assertAllowlistedSolariUrl(rawUrl);
  const client = createSolariClient();
  let browser: BrowserSession | undefined;
  let recordingEnabled = true;
  let stealthEnabled = true;
  let released = false;
  const launch = async (options?: Parameters<Solari["launch"]>[0]) => {
    const pending = client.launch(options);
    void pending.then((session) => {
      if (signal?.aborted) void session.close().catch(() => undefined);
    }).catch(() => undefined);
    return abortable(pending, signal);
  };

  try {
    try {
      browser = await launch({ recording: true, stealth: true, proxy: "us" });
    } catch (error) {
      if (!(error instanceof SolariError) || (error.status !== 402 && error.code !== "FeatureRequiresPlan")) throw error;
      recordingEnabled = false;
      stealthEnabled = false;
      browser = await launch();
    }

    const page = await abortable(browser.newPage(), signal);
    await page.route("**/*", async (route) => {
      const hostname = new URL(route.request().url()).hostname;
      if (isAllowedHostname(hostname)) await route.continue();
      else await route.abort();
    });
    let title = "";
    let finalUrl = url.href;
    let text = "";
    for (let attempt = 0; attempt < 2; attempt += 1) {
      if (attempt === 0) await abortable(page.goto(url.href, { waitUntil: "commit", timeout: 45_000 }), signal);
      else {
        await sleep(1_000, undefined, { signal });
        await abortable(page.reload({ waitUntil: "commit", timeout: 45_000 }), signal);
      }
      await abortable(page.waitForSelector("body", { timeout: 30_000 }), signal);
      title = await abortable(page.title(), signal);
      finalUrl = page.url();
      text = (await abortable(page.locator("body").innerText(), signal)).slice(0, 50_000);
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
    await abortable(browser.close(), signal);
    browser = undefined;
    await abortable(client.sessions.releaseAndWait(sessionId), signal);
    released = true;
    const session = await abortable(client.sessions.get(sessionId), signal);
    if (session.status !== "released") throw new Error(`Solari session was not released: ${session.status}`);
    const replay = recordingEnabled ? await replayFor(client, sessionId, signal) : {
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
