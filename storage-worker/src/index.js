const CACHE = "no-store";

function json(status, body) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": CACHE } });
}

function validKey(key) {
  return key.length > 0 && key.length <= 512 && !key.startsWith("/") && !key.split("/").includes("..");
}

const worker = {
  async scheduled(_event, env) {
    if (!env.WORKER_URL || !env.WORKER_CYCLE_TOKEN) throw new Error("Worker cycle trigger is not configured.");
    const response = await fetch(`${env.WORKER_URL.replace(/\/$/, "")}/cycle`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.WORKER_CYCLE_TOKEN}` },
      signal: AbortSignal.timeout(120_000),
    });
    if (response.status === 409) {
      const body = await response.json().catch(() => undefined);
      if (body?.code === "cycle_busy") return;
    }
    if (!response.ok) throw new Error(`Worker cycle failed (${response.status}).`);
  },

  async fetch(request, env) {
    if (!env.STORAGE_TOKEN || request.headers.get("Authorization") !== `Bearer ${env.STORAGE_TOKEN}`) {
      return json(401, { error: "unauthorized" });
    }
    const url = new URL(request.url);
    if (url.pathname === "/list" && request.method === "GET") {
      const prefix = url.searchParams.get("prefix") ?? "";
      if (prefix.length > 512 || prefix.startsWith("/") || prefix.split("/").includes("..")) {
        return json(400, { error: "invalid_prefix" });
      }
      const result = await env.DOCUMENTS.list({ prefix, limit: 1000 });
      return json(200, { keys: (result.objects ?? []).map((object) => object.key).sort() });
    }
    if (!url.pathname.startsWith("/object/")) return json(404, { error: "not_found" });
    let key;
    try {
      key = decodeURIComponent(url.pathname.slice("/object/".length));
    } catch {
      return json(400, { error: "invalid_key" });
    }
    if (!validKey(key)) return json(400, { error: "invalid_key" });

    if (request.method === "PUT") {
      await env.DOCUMENTS.put(key, request.body, {
        httpMetadata: { contentType: request.headers.get("Content-Type") ?? "application/octet-stream" },
      });
      return json(200, { stored: true });
    }
    if (request.method === "GET" || request.method === "HEAD") {
      const object = await env.DOCUMENTS.get(key);
      if (!object) return json(404, { error: "not_found" });
      const headers = new Headers({ "Cache-Control": CACHE });
      if (object.httpMetadata?.contentType) headers.set("Content-Type", object.httpMetadata.contentType);
      headers.set("Content-Length", String(object.size));
      return new Response(request.method === "HEAD" ? null : object.body, { status: 200, headers });
    }
    return json(405, { error: "method_not_allowed" });
  },
};

export default worker;
