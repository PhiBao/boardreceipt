import type { EvidenceLink, SourceAnchor } from "@/core/contracts";
import type { PolicyContext, PolicyRule, RuleOutcome } from "@/core/policy/engine";

export const section7203055 = {
  sourceUrl: "https://flsenate.gov/Laws/Statutes/2026/0720.3055",
  snapshotHash: "1762176b82a426f51c69093831999848a70b6947c51738037e741740d4da1660",
  version: "2026-720.3055",
  bidThresholdPercent: 10,
} as const;

function evidence(
  anchor: SourceAnchor,
  relation: EvidenceLink["relation"],
  ruleId: string,
  note?: string,
): EvidenceLink {
  return {
    id: `${ruleId}:${anchor.documentId}:${anchor.locator}`,
    source: anchor,
    relation,
    ruleId,
    ruleVersion: section7203055.version,
    note,
  };
}

function invoiceEvidence(context: PolicyContext, ruleId: string): EvidenceLink[] {
  return context.invoice.lines.map((line) => evidence(
    line.sourceAnchor,
    "requires",
    ruleId,
    "Invoice line is checked against the written contract.",
  ));
}

export const writtenContractRule: PolicyRule = {
  id: "florida.720.3055.written_contract",
  version: section7203055.version,
  evaluate(context: PolicyContext): RuleOutcome {
    if (!context.contract) {
      return {
        ruleId: this.id,
        ruleVersion: this.version,
        status: "fail",
        reason: "No written contract was found for this vendor and service.",
        evidenceLinks: invoiceEvidence(context, this.id),
      };
    }

    return {
      ruleId: this.id,
      ruleVersion: this.version,
      status: "pass",
      reason: "A written contract is on record.",
      evidenceLinks: context.contract.clauses
        .filter((clause) => clause.kind === "scope")
        .map((clause) => evidence(clause.sourceAnchor, "supports", this.id)),
    };
  },
};

export const competitiveBidRule: PolicyRule = {
  id: "florida.720.3055.competitive_bids",
  version: section7203055.version,
  evaluate(context: PolicyContext): RuleOutcome {
    if (!context.contract) {
      return {
        ruleId: this.id,
        ruleVersion: this.version,
        status: "fail",
        reason: "Competitive-bid requirements cannot be checked without a contract.",
        evidenceLinks: invoiceEvidence(context, this.id),
      };
    }

    const thresholdCents = Math.floor(
      context.association.annualBudgetCents * section7203055.bidThresholdPercent / 100,
    );
    const contractValue = context.contract.annualValueCents;
    const bidClause = context.contract.clauses.find((clause) => clause.kind === "bid_threshold");
    const ruleEvidence = bidClause
      ? [evidence(bidClause.sourceAnchor, "requires", this.id)]
      : invoiceEvidence(context, this.id);

    if (contractValue === undefined) {
      return {
        ruleId: this.id,
        ruleVersion: this.version,
        status: "review",
        reason: "The contract value is missing, so the 10% budget threshold cannot be evaluated.",
        evidenceLinks: ruleEvidence,
      };
    }

    if (context.contract.bidRequirement === "unknown") {
      return {
        ruleId: this.id,
        ruleVersion: this.version,
        status: "review",
        reason: "The contract does not say whether competitive bids are required or exempt.",
        evidenceLinks: ruleEvidence,
      };
    }

    if (context.contract.bidRequirement === "exempt") {
      if (!context.contract.bidExceptionReason) {
        return {
          ruleId: this.id,
          ruleVersion: this.version,
          status: "review",
          reason: "The contract claims a bid exception but gives no reason.",
          evidenceLinks: ruleEvidence,
        };
      }
      return {
        ruleId: this.id,
        ruleVersion: this.version,
        status: "pass",
        reason: `Competitive bids are exempt: ${context.contract.bidExceptionReason}.`,
        evidenceLinks: ruleEvidence,
      };
    }

    const acceptedBid = context.bid?.status === "accepted" ? context.bid : undefined;
    if (!acceptedBid) {
      return {
        ruleId: this.id,
        ruleVersion: this.version,
        status: "fail",
        reason: contractValue > thresholdCents
          ? "The contract exceeds 10% of the annual budget and no accepted competitive bid was found."
          : "The governing contract requires competitive bids and no accepted bid was found.",
        evidenceLinks: ruleEvidence,
      };
    }

    return {
      ruleId: this.id,
      ruleVersion: this.version,
      status: "pass",
      reason: "An accepted competitive bid is on record.",
      evidenceLinks: [evidence(acceptedBid.sourceAnchor, "supports", this.id)],
    };
  },
};

export function isSection7203055SnapshotCurrent(hash: string): boolean {
  return hash === section7203055.snapshotHash;
}
