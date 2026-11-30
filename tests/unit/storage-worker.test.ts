import { afterEach, describe, expect, it, vi } from "vitest";

const { default: worker } = await import("../../storage-worker/src/index.js");

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("storage worker cron trigger", () => {
  it("calls the protected Fly cycle endpoint every minute", async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await worker.scheduled({}, {
      WORKER_URL: "https://boardreceipt-worker.fly.dev/",
      WORKER_CYCLE_TOKEN: "test-token",
    });
    expect(fetchMock).toHaveBeenCalledWith("https://boardreceipt-worker.fly.dev/cycle", expect.objectContaining({
      method: "POST",
      headers: { Authorization: "Bearer test-token" },
    }));
  });

  it("acknowledges an already-running Fly cycle without a false failure", async () => {
    const fetchMock = vi.fn(async () => Response.json({ status: "busy", code: "cycle_busy" }, { status: 409 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(worker.scheduled({}, {
      WORKER_URL: "https://boardreceipt-worker.fly.dev",
      WORKER_CYCLE_TOKEN: "test-token",
    })).resolves.toBeUndefined();
  });

  it("fails closed when the trigger is not configured", async () => {
    await expect(worker.scheduled({}, {})).rejects.toThrow("not configured");
  });
});
