import { describe, expect, it } from "vitest";
import { callTreg, companyEnrich } from "@/connectors/treg/client";
import { assertAllowlistedSolariUrl } from "@/connectors/solari/client";

describe("SSRF controls", () => {
  it("rejects arbitrary Treg endpoints before any fetch", async () => {
    await expect(callTreg({ endpoint: "https://evil.example/tool" as "treg.web.search" })).rejects.toThrow("not allowlisted");
  });

  it("rejects malformed vendor domains", () => {
    expect(() => companyEnrich("https://evil.example")).toThrow("valid company domain");
    expect(() => companyEnrich("flsenate.gov@evil.example")).toThrow("valid company domain");
  });

  it("rejects lookalike and credential-bearing Solari URLs", () => {
    for (const url of [
      "https://flsenate.gov.evil.example/Laws",
      "https://evil.example/?next=https://flsenate.gov",
      "https://flsenate.gov@evil.example/",
      "http://flsenate.gov/",
    ]) {
      expect(() => assertAllowlistedSolariUrl(url)).toThrow("restricted");
    }
  });
});
