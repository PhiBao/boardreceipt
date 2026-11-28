import { addBusinessDays } from "date-fns";
import type { EvidenceLink, SourceAnchor } from "@/core/contracts";
import type { PolicyContext, PolicyRule, RuleOutcome } from "@/core/policy/engine";

export const section720303 = {
  sourceUrl: "https://flsenate.gov/Laws/Statutes/2026/720.303",
  snapshotHash: "490b7c9e3f5030898d672b175aa2280b0e73545fda6f19a8f7fc4d7dff5fbee0",
  version: "2026-720.303",
  retentionYears: 7,
  bidRetentionYears: 1,
  votingRetentionYears: 1,
  recordsRequestBusinessDays: 10,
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
    ruleVersion: section720303.version,
    note,
  };
}

export function recordsRequestDeadline(receivedAt: string): string {
  return addBusinessDays(new Date(receivedAt), section720303.recordsRequestBusinessDays).toISOString();
}

export const meetingVoteRecordRule: PolicyRule = {
  id: "florida.720.303.meeting_vote_record",
  version: section720303.version,
  evaluate(context: PolicyContext): RuleOutcome {
    if (!context.requiresApproval) {
      return {
        ruleId: this.id,
        ruleVersion: this.version,
        status: "pass",
        reason: "No board approval is required for this invoice.",
        evidenceLinks: [],
      };
    }

    if (!context.approval) {
      return {
        ruleId: this.id,
        ruleVersion: this.version,
        status: "fail",
        reason: "Board approval is required, but no meeting vote record was found.",
        evidenceLinks: context.invoice.lines.map((line) => evidence(
          line.sourceAnchor,
          "requires",
          this.id,
          "Invoice line requires an approval record.",
        )),
      };
    }

    if (context.approval.outcome !== "approved") {
      return {
        ruleId: this.id,
        ruleVersion: this.version,
        status: "fail",
        reason: `The recorded board outcome was ${context.approval.outcome}, not approved.`,
        evidenceLinks: [evidence(context.approval.sourceAnchor, "contradicts", this.id)],
      };
    }

    return {
      ruleId: this.id,
      ruleVersion: this.version,
      status: "pass",
      reason: "A board approval vote is recorded in the minutes.",
      evidenceLinks: [evidence(context.approval.sourceAnchor, "approves", this.id)],
    };
  },
};

export function isSection720303SnapshotCurrent(hash: string): boolean {
  return hash === section720303.snapshotHash;
}
