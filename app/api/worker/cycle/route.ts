export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const workerUrl = process.env.WORKER_URL;
  const cycleToken = process.env.WORKER_CYCLE_TOKEN;
  if (!workerUrl || !cycleToken) {
    return Response.json({ error: "worker_not_configured" }, { status: 503 });
  }

  const response = await fetch(`${workerUrl.replace(/\/$/, "")}/cycle`, {
    method: "POST",
    headers: { Authorization: `Bearer ${cycleToken}` },
    signal: AbortSignal.timeout(120_000),
    cache: "no-store",
  }).catch(() => undefined);
  if (response?.status === 409) {
    const body = await response.json().catch(() => undefined);
    if (body?.code === "cycle_busy") {
      return Response.json({ status: "busy" }, { status: 200, headers: { "Cache-Control": "no-store" } });
    }
  }
  if (!response?.ok) {
    return Response.json({ error: "worker_cycle_failed", status: response?.status ?? 502 }, { status: 502 });
  }
  return Response.json({ status: "ok" }, { status: 200, headers: { "Cache-Control": "no-store" } });
}
