function configuration() {
  const url = process.env.STORAGE_WORKER_URL;
  const token = process.env.STORAGE_TOKEN;
  if (!url || !token) throw new Error("STORAGE_WORKER_URL and STORAGE_TOKEN are required for Worker-backed R2 storage.");
  const parsed = new URL(url);
  if (parsed.protocol !== "https:") throw new Error("STORAGE_WORKER_URL must use HTTPS.");
  return { url: parsed, token };
}

export async function putStorageWorkerObject(key: string, bytes: Uint8Array): Promise<void> {
  const config = configuration();
  const response = await fetch(new URL(`/object/${encodeURIComponent(key)}`, config.url), {
    method: "PUT",
    headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/octet-stream" },
    body: Uint8Array.from(bytes).buffer,
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Storage Worker PUT failed (${response.status}).`);
}

export async function getStorageWorkerObject(key: string): Promise<Uint8Array> {
  const config = configuration();
  const response = await fetch(new URL(`/object/${encodeURIComponent(key)}`, config.url), {
    headers: { Authorization: `Bearer ${config.token}` },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Storage Worker GET failed (${response.status}).`);
  return new Uint8Array(await response.arrayBuffer());
}

export async function listStorageWorkerObjects(prefix: string): Promise<string[]> {
  const config = configuration();
  const response = await fetch(new URL(`/list?prefix=${encodeURIComponent(prefix)}`, config.url), {
    headers: { Authorization: `Bearer ${config.token}` },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Storage Worker LIST failed (${response.status}).`);
  const body = await response.json() as { keys?: unknown };
  if (!Array.isArray(body.keys) || !body.keys.every((key) => typeof key === "string")) {
    throw new Error("Storage Worker LIST returned an invalid key list.");
  }
  return body.keys.sort();
}
