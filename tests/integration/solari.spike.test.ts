import { describe, expect, it } from "vitest";
import { assertAllowlistedSolariUrl, createSolariClient } from "@/connectors/solari/client";

describe("Solari connector", () => {
  it("allows only the official Florida Senate HTTPS host", () => {
    expect(assertAllowlistedSolariUrl("https://flsenate.gov/Laws/Statutes/2026/0720.3055").hostname).toBe("flsenate.gov");
    expect(assertAllowlistedSolariUrl("https://search.sunbiz.org/Inquiry/CorporationSearch").hostname).toBe("search.sunbiz.org");
    expect(assertAllowlistedSolariUrl("https://www2.myfloridalicense.com/online-services/").hostname).toBe("www2.myfloridalicense.com");
    expect(() => assertAllowlistedSolariUrl("https://example.com")).toThrow("restricted");
    expect(() => assertAllowlistedSolariUrl("http://flsenate.gov/")).toThrow("restricted");
  });

  it("fails closed when the API key is missing", () => {
    const previous = process.env.SOLARI_API_KEY;
    delete process.env.SOLARI_API_KEY;
    try {
      expect(() => createSolariClient()).toThrow("SOLARI_API_KEY");
    } finally {
      if (previous !== undefined) process.env.SOLARI_API_KEY = previous;
    }
  });
});
