import { describe, expect, it } from "vitest";
import type { RuleOutcome } from "@/core/policy/engine";
import { combineRuleOutcomes } from "@/core/policy/outcomes";

function outcome(status: RuleOutcome["status"], ruleId: string): RuleOutcome {
  return {
    ruleId,
    ruleVersion: "v1",
    status,
    reason: `${ruleId} ${status}`,
    evidenceLinks: [],
  };
}

describe("policy outcomes", () => {
  it("releases only when every rule passes", () => {
    expect(combineRuleOutcomes([outcome("pass", "scope"), outcome("pass", "approval")]).status).toBe("pass");
  });

  it("fails closed when any rule fails", () => {
    expect(combineRuleOutcomes([outcome("pass", "scope"), outcome("fail", "approval")]).status).toBe("fail");
  });

  it("requests review when evidence is uncertain", () => {
    expect(combineRuleOutcomes([outcome("pass", "scope"), outcome("review", "statute")]).status).toBe("review");
  });

  it("does not treat an empty rule set as a pass", () => {
    expect(combineRuleOutcomes([]).status).toBe("review");
  });
});
