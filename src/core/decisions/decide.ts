import type { DecisionReceipt, EvidenceLink } from "@/core/contracts";
import { floridaRules } from "@/core/rules";
import { evaluatePolicy, type PolicyContext } from "@/core/policy/engine";
import { combineRuleOutcomes } from "@/core/policy/outcomes";
import type { InvoiceMatch } from "@/core/matching/match-invoice";

export interface DecideInput {
  decisionId: string;
  runId: string;
  match: InvoiceMatch;
  createdAt: string;
}

function uniqueLinks(links: EvidenceLink[]): EvidenceLink[] {
  const seen = new Set<string>();
  return links.filter((link) => {
    if (seen.has(link.id)) return false;
    seen.add(link.id);
    return true;
  });
}

export function decide(input: DecideInput): DecisionReceipt {
  const { match } = input;
  const policyContext: PolicyContext = {
    association: match.association,
    invoice: match.invoice,
    contract: match.contract,
    bid: match.bid,
    approval: match.approval,
    vendor: match.vendor,
    requiresApproval: match.requiresApproval,
  };

  const ruleOutcomes = evaluatePolicy(floridaRules, policyContext);
  const combined = combineRuleOutcomes(ruleOutcomes);
  const ruleLinks = ruleOutcomes.flatMap((outcome) => outcome.evidenceLinks);
  const allLinks = uniqueLinks([...match.evidenceLinks, ...ruleLinks]);

  if (match.duplicate) {
    return {
      id: input.decisionId,
      runId: input.runId,
      invoiceId: match.invoice.id,
      outcome: "hold",
      reason: `Duplicate of invoice ${match.duplicate.invoiceNumber}.`,
      evidenceLinks: allLinks,
      ruleVersions: [...new Set(ruleOutcomes.map((outcome) => outcome.ruleVersion))],
      missingArtifacts: [],
      permittedNextAction: "none",
      createdAt: input.createdAt,
    };
  }

  if (match.ambiguous || match.confidence < 0.7) {
    return {
      id: input.decisionId,
      runId: input.runId,
      invoiceId: match.invoice.id,
      outcome: "review",
      reason: match.ambiguous
        ? "Multiple contracts match this invoice."
        : "Evidence matching is incomplete or ambiguous.",
      evidenceLinks: allLinks,
      ruleVersions: [...new Set(ruleOutcomes.map((outcome) => outcome.ruleVersion))],
      missingArtifacts: ["Unambiguous contract match"],
      permittedNextAction: "review",
      createdAt: input.createdAt,
    };
  }

  if (match.unsupportedLines.length > 0) {
    return {
      id: input.decisionId,
      runId: input.runId,
      invoiceId: match.invoice.id,
      outcome: "hold",
      reason: `Unsupported invoice lines: ${match.unsupportedLines.map((line) => line.description).join(", ")}.`,
      evidenceLinks: uniqueLinks([
        ...allLinks,
        ...match.unsupportedLines.map((line) => ({
          id: `unsupported:${line.id}`,
          source: line.sourceAnchor,
          relation: "excludes" as const,
          note: `No matching contract scope for ${line.description}.`,
        })),
      ]),
      ruleVersions: [...new Set(ruleOutcomes.map((outcome) => outcome.ruleVersion))],
      missingArtifacts: ["Contract scope or board approval for unsupported lines"],
      permittedNextAction: "request_documents",
      createdAt: input.createdAt,
    };
  }

  if (combined.status === "fail") {
    return {
      id: input.decisionId,
      runId: input.runId,
      invoiceId: match.invoice.id,
      outcome: "hold",
      reason: combined.reason,
      evidenceLinks: allLinks,
      ruleVersions: [...new Set(ruleOutcomes.map((outcome) => outcome.ruleVersion))],
      missingArtifacts: combined.failedRuleIds,
      permittedNextAction: "request_documents",
      createdAt: input.createdAt,
    };
  }

  if (combined.status === "review") {
    return {
      id: input.decisionId,
      runId: input.runId,
      invoiceId: match.invoice.id,
      outcome: "review",
      reason: combined.reason,
      evidenceLinks: allLinks,
      ruleVersions: [...new Set(ruleOutcomes.map((outcome) => outcome.ruleVersion))],
      missingArtifacts: combined.reviewRuleIds,
      permittedNextAction: "review",
      createdAt: input.createdAt,
    };
  }

  return {
    id: input.decisionId,
    runId: input.runId,
    invoiceId: match.invoice.id,
    outcome: "release",
    reason: combined.reason,
    evidenceLinks: allLinks,
    ruleVersions: [...new Set(ruleOutcomes.map((outcome) => outcome.ruleVersion))],
    missingArtifacts: [],
    permittedNextAction: "approve_for_payment",
    createdAt: input.createdAt,
  };
}
