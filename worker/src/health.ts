import { createServer } from "node:http";

let lastCycleAt: string | undefined;
let lastError: string | undefined;
let cycleRunning = false;

export function recordWorkerCycle(at: string, error?: string): void {
  lastCycleAt = at;
  lastError = error;
}

interface HealthOptions {
  cycleToken?: string;
  onCycle?: () => Promise<void>;
}

export function startWorkerHealth(port = Number(process.env.PORT ?? 3000), options: HealthOptions = {}) {
  const server = createServer(async (request, response) => {
    if (request.url === "/health" && request.method === "GET") {
      response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      response.end(JSON.stringify({ status: lastError ? "degraded" : "ok", worker: "boardreceipt", lastCycleAt, lastError }));
      return;
    }
    if (request.url === "/cycle" && request.method === "POST") {
      if (!options.cycleToken || request.headers.authorization !== `Bearer ${options.cycleToken}`) {
        response.writeHead(401).end();
        return;
      }
      if (!options.onCycle) {
        response.writeHead(503, { "Content-Type": "application/json", "Cache-Control": "no-store" });
        response.end(JSON.stringify({ error: "worker_cycle_not_configured" }));
        return;
      }
      if (cycleRunning) {
        response.writeHead(409, { "Content-Type": "application/json", "Cache-Control": "no-store" });
        response.end(JSON.stringify({ status: "busy", code: "cycle_busy" }));
        return;
      }
      cycleRunning = true;
      try {
        await options.onCycle();
        response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
        response.end(JSON.stringify({ status: "ok", lastCycleAt }));
      } catch (error) {
        recordWorkerCycle(new Date().toISOString(), error instanceof Error ? error.message : "Worker cycle failed.");
        response.writeHead(500, { "Content-Type": "application/json" });
        response.end(JSON.stringify({ status: "failed" }));
      } finally {
        cycleRunning = false;
      }
      return;
    }
    response.writeHead(404).end();
  });
  server.listen(port, "0.0.0.0");
  return server;
}
