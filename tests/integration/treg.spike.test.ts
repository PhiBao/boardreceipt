import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { companyEnrich, TregError } from "@/connectors/treg/client";

const previousToken = process.env.TREG_API_KEY;
const previousLegacyToken = process.env.TREG_TOKEN;
const previousOrg = process.env.TREG_ORG_ID;

beforeEach(() => {
  process.env.TREG_API_KEY = "test-token";
  process.env.TREG_ORG_ID = "test-org";
});

afterEach(() => {
  if (previousToken === undefined) delete process.env.TREG_API_KEY; else process.env.TREG_API_KEY = previousToken;
  if (previousLegacyToken === undefined) delete process.env.TREG_TOKEN; else process.env.TREG_TOKEN = previousLegacyToken;
  if (previousOrg === undefined) delete process.env.TREG_ORG_ID; else process.env.TREG_ORG_ID = previousOrg;
});

describe("Treg connector", () => {
  it("sends the required auth, metadata, cap, and idempotency headers", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ name: "Stripe" }), {
      status: 200,
      headers: { "X-Treg-Call-Id": "call-1", "X-Treg-Cost-Micro": "9800" },
    }));
    const receipt = await companyEnrich("stripe.com", { fetch: fetcher, idempotencyKey: "key-1" });
    expect(receipt.callId).toBe("call-1");
    expect(receipt.costMicro).toBe(9_800);
    const [url, init] = fetcher.mock.calls[0];
    expect(String(url)).toContain("companyenrich.companies.enrich?domain=stripe.com");
    const headers = new Headers(init?.headers);
    expect(headers.get("X-Treg-Token")).toBe("test-token");
    expect(headers.get("X-Treg-Org")).toBe("test-org");
    expect(headers.get("X-Treg-Meta")).toContain("customer=boardreceipt");
    expect(headers.get("X-Treg-Route-Max-Cost")).toBe("0.10");
    expect(headers.get("Idempotency-Key")).toBe("key-1");
  });

  it("retries a transport failure once with the same idempotency key", async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockRejectedValueOnce(new Error("network dropped"))
      .mockResolvedValueOnce(new Response(JSON.stringify({ name: "Stripe" }), {
        status: 200,
        headers: { "X-Treg-Call-Id": "call-2", "X-Treg-Cost-Micro": "0", "X-Treg-Original-Cost-Micro": "9800", "X-Treg-Idempotent-Replay": "true" },
      }));
    const receipt = await companyEnrich("stripe.com", { fetch: fetcher, idempotencyKey: "same-key" });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(new Headers(fetcher.mock.calls[0][1]?.headers).get("Idempotency-Key")).toBe("same-key");
    expect(new Headers(fetcher.mock.calls[1][1]?.headers).get("Idempotency-Key")).toBe("same-key");
    expect(receipt.replayed).toBe(true);
    expect(receipt.originalCostMicro).toBe(9_800);
  });

  it("surfaces a cap refusal without retrying or inventing a charge", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ error: "route_max_cost" }), { status: 402 }));
    await expect(companyEnrich("stripe.com", { fetch: fetcher, maxCostUsd: "0.000001" })).rejects.toMatchObject({
      name: "TregError",
      status: 402,
      code: "route_max_cost",
    } satisfies Partial<TregError>);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("fails closed when credentials are missing", async () => {
    delete process.env.TREG_API_KEY;
    delete process.env.TREG_TOKEN;
    await expect(companyEnrich("stripe.com")).rejects.toThrow("TREG_API_KEY or TREG_TOKEN");
  });
});
