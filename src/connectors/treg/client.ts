import { randomUUID } from "node:crypto";

const baseUrl = "https://treg.to/call/";
const allowedEndpoints = new Set(["companyenrich.companies.enrich", "treg.web.search"]);

export interface TregReceipt {
  endpoint: string;
  status: number;
  callId?: string;
  costMicro?: number;
  originalCostMicro?: number;
  replayed: boolean;
  servedBy?: string;
  body: unknown;
}

export class TregError extends Error {
  readonly status: number;
  readonly code: string;
  readonly receipt?: TregReceipt;

  constructor(status: number, code: string, receipt?: TregReceipt) {
    super(`Treg request failed (${status} ${code}).`);
    this.name = "TregError";
    this.status = status;
    this.code = code;
    this.receipt = receipt;
  }
}

export interface TregCallInput {
  endpoint: "companyenrich.companies.enrich" | "treg.web.search";
  method?: "GET" | "POST";
  query?: Record<string, string>;
  body?: unknown;
  idempotencyKey?: string;
  maxCostUsd?: string;
  meta?: string;
  fetch?: typeof fetch;
  signal?: AbortSignal;
}

function numberHeader(headers: Headers, name: string): number | undefined {
  const value = headers.get(name);
  if (value === null || value === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

async function errorCode(response: Response): Promise<string> {
  try {
    const body = await response.clone().json() as {
      error?: string;
      code?: string;
      detail?: { error?: string; code?: string };
    };
    return body.error ?? body.code ?? body.detail?.error ?? body.detail?.code ?? `http_${response.status}`;
  } catch {
    return `http_${response.status}`;
  }
}

export async function callTreg(input: TregCallInput): Promise<TregReceipt> {
  if (!allowedEndpoints.has(input.endpoint)) throw new Error("Treg endpoint is not allowlisted.");
  const token = process.env.TREG_API_KEY ?? process.env.TREG_TOKEN;
  const org = process.env.TREG_ORG_ID;
  if (!token) throw new Error("TREG_API_KEY or TREG_TOKEN is required.");
  if (!org) throw new Error("TREG_ORG_ID is required.");

  const url = new URL(`${baseUrl}${input.endpoint}`);
  for (const [key, value] of Object.entries(input.query ?? {})) url.searchParams.set(key, value);
  const idempotencyKey = input.idempotencyKey ?? randomUUID();
  const fetcher = input.fetch ?? fetch;
  const requestSignal = input.signal
    ? AbortSignal.any([input.signal, AbortSignal.timeout(30_000)])
    : AbortSignal.timeout(30_000);
  const headers = new Headers({
    "X-Treg-Token": token,
    "X-Treg-Org": org,
    "X-Treg-Meta": input.meta ?? "customer=boardreceipt, feature=vendor-verification",
    "Idempotency-Key": idempotencyKey,
    "X-Treg-Route-Max-Cost": input.maxCostUsd ?? "0.10",
  });
  if (input.body !== undefined) headers.set("Content-Type", "application/json");

  for (let attempt = 0; attempt < 2; attempt += 1) {
    let response: Response;
    try {
      response = await fetcher(url, {
        method: input.method ?? (input.body === undefined ? "GET" : "POST"),
        headers,
        body: input.body === undefined ? undefined : JSON.stringify(input.body),
        signal: requestSignal,
      });
    } catch (error) {
      if (input.signal?.aborted) throw error;
      if (attempt === 1) throw error;
      continue;
    }

    if (!response.ok) {
      const code = await errorCode(response);
      const retryable = response.status === 408 || response.status === 409 || response.status === 429 || response.status >= 500;
      if (retryable && attempt === 0) continue;
      throw new TregError(response.status, code, {
        endpoint: input.endpoint,
        status: response.status,
        callId: response.headers.get("X-Treg-Call-Id") ?? undefined,
        costMicro: numberHeader(response.headers, "X-Treg-Cost-Micro"),
        originalCostMicro: numberHeader(response.headers, "X-Treg-Original-Cost-Micro"),
        replayed: response.headers.get("X-Treg-Idempotent-Replay")?.toLowerCase() === "true",
        servedBy: response.headers.get("X-Treg-Served-By") ?? undefined,
        body: { error: code },
      });
    }

    const body = await response.json() as unknown;
    return {
      endpoint: input.endpoint,
      status: response.status,
      callId: response.headers.get("X-Treg-Call-Id") ?? undefined,
      costMicro: numberHeader(response.headers, "X-Treg-Cost-Micro"),
      originalCostMicro: numberHeader(response.headers, "X-Treg-Original-Cost-Micro"),
      replayed: response.headers.get("X-Treg-Idempotent-Replay")?.toLowerCase() === "true",
      servedBy: response.headers.get("X-Treg-Served-By") ?? undefined,
      body,
    };
  }

  throw new Error("Treg retry loop ended unexpectedly.");
}

export function companyEnrich(domain: string, options: Omit<TregCallInput, "endpoint" | "method" | "query"> = {}): Promise<TregReceipt> {
  if (!/^[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(domain)) throw new Error("A valid company domain is required.");
  return callTreg({ ...options, endpoint: "companyenrich.companies.enrich", method: "GET", query: { domain } });
}

export function webSearch(query: string, options: Omit<TregCallInput, "endpoint" | "method" | "body"> = {}): Promise<TregReceipt> {
  if (!query.trim()) throw new Error("A search query is required.");
  return callTreg({ ...options, endpoint: "treg.web.search", method: "POST", body: { q: query, limit: 5 } });
}
