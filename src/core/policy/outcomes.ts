import type { RuleOutcome, RuleStatus } from "./engine";

export function combineRuleOutcomes(outcomes: RuleOutcome[]): {
  status: RuleStatus;
  reason: string;
  failedRuleIds: string[];
  reviewRuleIds: string[];
} {
  if (outcomes.length === 0) {
    return {
      status: "review",
      reason: "No policy rules were evaluated.",
      failedRuleIds: [],
      reviewRuleIds: [],
    };
  }

  const failed = outcomes.filter((outcome) => outcome.status === "fail");
  const review = outcomes.filter((outcome) => outcome.status === "review");

  if (failed.length > 0) {
    return {
      status: "fail",
      reason: failed.map((outcome) => outcome.reason).join(" "),
      failedRuleIds: failed.map((outcome) => outcome.ruleId),
      reviewRuleIds: review.map((outcome) => outcome.ruleId),
    };
  }

  if (review.length > 0) {
    return {
      status: "review",
      reason: review.map((outcome) => outcome.reason).join(" "),
      failedRuleIds: [],
      reviewRuleIds: review.map((outcome) => outcome.ruleId),
    };
  }

  return {
    status: "pass",
    reason: "All required checks passed.",
    failedRuleIds: [],
    reviewRuleIds: [],
  };
}
