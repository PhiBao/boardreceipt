import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "../../app/api/worker/cycle/route";

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.CRON_SECRET;
  delete process.env.WORKER_URL;
  delete process.env.WORKER_CYCLE_TOKEN;
});

describe("Vercel worker cycle route", () => {
  it("treats the Fly busy receipt as an acknowledged backup trigger", async () => {
    process.env.CRON_SECRET = "cron-test";
    process.env.WORKER_URL = "https://boardreceipt-worker.fly.dev";
    process.env.WORKER_CYCLE_TOKEN = "cycle-test";
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ status: "busy", code: "cycle_busy" }, { status: 409 })));

    const response = await GET(new Request("https://boardreceipt.vercel.app/api/worker/cycle", {
      headers: { Authorization: "Bearer cron-test" },
    }));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ status: "busy" });
  });
});
