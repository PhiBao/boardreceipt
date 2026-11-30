import { request } from "node:http";
import { once } from "node:events";
import { describe, expect, it } from "vitest";
import { startWorkerHealth } from "../../worker/src/health";

function postCycle(port: number): Promise<{ status: number; body: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const req = request({
      host: "127.0.0.1",
      port,
      path: "/cycle",
      method: "POST",
      headers: { Authorization: "Bearer test-token", Connection: "close" },
    }, (response) => {
      let body = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => { body += chunk; });
      response.on("end", () => resolve({ status: response.statusCode ?? 0, body: body ? JSON.parse(body) : {} }));
    });
    req.on("error", reject);
    req.end();
  });
}

describe("worker cycle endpoint", () => {
  it("returns an explicit busy receipt while another cycle is active", async () => {
    let release!: () => void;
    let started!: () => void;
    const running = new Promise<void>((resolve) => { release = resolve; });
    const entered = new Promise<void>((resolve) => { started = resolve; });
    const server = startWorkerHealth(0, {
      cycleToken: "test-token",
      onCycle: async () => { started(); await running; },
    });
    await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Worker test port is unavailable.");
    try {
      const first = postCycle(address.port);
      await entered;
      await expect(postCycle(address.port)).resolves.toEqual({ status: 409, body: { status: "busy", code: "cycle_busy" } });
      release();
      await expect(first).resolves.toMatchObject({ status: 200, body: { status: "ok" } });
    } finally {
      release();
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    }
  });

  it("fails closed when the HTTP worker has no cycle handler", async () => {
    const server = startWorkerHealth(0, { cycleToken: "test-token" });
    await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Worker test port is unavailable.");
    try {
      await expect(postCycle(address.port)).resolves.toEqual({
        status: 503,
        body: { error: "worker_cycle_not_configured" },
      });
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    }
  });
});
