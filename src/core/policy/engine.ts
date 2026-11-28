import type {
  ApprovalRecord,
  AssociationProfile,
  BidRecord,
  ContractRecord,
  EvidenceLink,
  InvoiceRecord,
  VendorRecord,
} from "@/core/contracts";

export type RuleStatus = "pass" | "fail" | "review";

export interface PolicyContext {
  association: AssociationProfile;
  invoice: InvoiceRecord;
  contract?: ContractRecord;
  bid?: BidRecord;
  approval?: ApprovalRecord;
  vendor?: VendorRecord;
  requiresApproval?: boolean;
}

export interface RuleOutcome {
  ruleId: string;
  ruleVersion: string;
  status: RuleStatus;
  reason: string;
  evidenceLinks: EvidenceLink[];
}

export interface PolicyRule {
  id: string;
  version: string;
  evaluate(context: PolicyContext): RuleOutcome;
}

export function evaluatePolicy(rules: PolicyRule[], context: PolicyContext): RuleOutcome[] {
  return rules.map((rule) => ({
    ...rule.evaluate(context),
    ruleId: rule.id,
    ruleVersion: rule.version,
  }));
}
