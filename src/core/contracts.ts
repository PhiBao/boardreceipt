import { z } from "zod";

const id = z.string().min(1).max(128);
const timestamp = z.string().min(1);
const cents = z.number().int().nonnegative();
const confidence = z.number().min(0).max(1);

export const sourceAnchorSchema = z.object({
  documentId: id,
  kind: z.enum(["page", "line", "cell", "message", "section"]),
  locator: z.string().min(1),
  quote: z.string().min(1),
}).strict();

export const evidenceLinkSchema = z.object({
  id: id,
  source: sourceAnchorSchema,
  relation: z.enum(["supports", "contradicts", "requires", "excludes", "approves", "duplicates"]),
  ruleId: id.optional(),
  ruleVersion: z.string().min(1).optional(),
  note: z.string().optional(),
}).strict();

export const associationProfileSchema = z.object({
  id: id,
  name: z.string().min(1),
  jurisdiction: z.literal("FL"),
  parcelCount: z.number().int().positive(),
  annualBudgetCents: cents,
  governingDocumentIds: z.array(id),
  status: z.enum(["active", "inactive"]),
}).strict();

export const evidenceDocumentSchema = z.object({
  id: id,
  associationId: id,
  kind: z.enum(["invoice", "contract", "bid", "approval", "minutes", "budget", "vendor", "statute", "other"]),
  fileName: z.string().min(1),
  mimeType: z.string().min(1),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  storageKey: z.string().min(1),
  receivedAt: timestamp,
  sourceUrl: z.string().url().refine((value) => {
    const protocol = new URL(value).protocol;
    return protocol === "https:" || protocol === "http:";
  }, "Source URL must use HTTP or HTTPS.").optional(),
  text: z.string().optional(),
}).strict();

export const extractedFactSchema = z.object({
  id: id,
  documentId: id,
  type: z.enum([
    "invoice_header",
    "invoice_line",
    "contract_header",
    "contract_clause",
    "bid_total",
    "approval",
    "vendor",
    "budget",
    "statute_rule",
  ]),
  payload: z.record(z.string(), z.unknown()),
  anchors: z.array(sourceAnchorSchema).min(1),
  confidence,
  extractorVersion: z.string().min(1),
}).strict();

export const invoiceLineSchema = z.object({
  id: id,
  description: z.string().min(1),
  amountCents: cents,
  sourceAnchor: sourceAnchorSchema,
}).strict();

export const invoiceRecordSchema = z.object({
  id: id,
  associationId: id,
  vendorId: id,
  invoiceNumber: z.string().min(1),
  issuedAt: timestamp,
  dueAt: timestamp,
  totalCents: cents,
  lines: z.array(invoiceLineSchema).min(1),
  sourceDocumentId: id,
  duplicateKey: z.string().min(1),
}).strict();

export const contractClauseSchema = z.object({
  id: id,
  kind: z.enum(["scope", "rate", "exclusion", "term", "bid_threshold", "approval"]),
  text: z.string().min(1),
  sourceAnchor: sourceAnchorSchema,
}).strict();

export const contractRecordSchema = z.object({
  id: id,
  associationId: id,
  vendorId: id,
  title: z.string().min(1),
  effectiveAt: timestamp,
  expiresAt: timestamp.optional(),
  annualValueCents: cents.optional(),
  bidRequirement: z.enum(["required", "exempt", "unknown"]).default("unknown"),
  bidExceptionReason: z.string().optional(),
  clauses: z.array(contractClauseSchema).min(1),
  sourceDocumentId: id,
}).strict();

export const bidRecordSchema = z.object({
  id: id,
  associationId: id,
  vendorId: id,
  project: z.string().min(1),
  amountCents: cents,
  receivedAt: timestamp,
  status: z.enum(["submitted", "accepted", "rejected"]),
  sourceDocumentId: id,
  sourceAnchor: sourceAnchorSchema,
}).strict();

export const approvalRecordSchema = z.object({
  id: id,
  associationId: id,
  meetingAt: timestamp,
  motion: z.string().min(1),
  outcome: z.enum(["approved", "rejected", "not_found"]),
  invoiceNumber: z.string().min(1).optional(),
  approvedAmountCents: cents.optional(),
  sourceDocumentId: id,
  sourceAnchor: sourceAnchorSchema,
}).strict();

export const vendorRecordSchema = z.object({
  id: id,
  associationId: id,
  legalName: z.string().min(1),
  domain: z.string().optional(),
  licenseStatus: z.enum(["verified", "unverified", "expired", "unknown"]),
  sourceEvidenceIds: z.array(id),
}).strict();

export const obligationRuleSchema = z.object({
  id: id,
  jurisdiction: z.literal("FL"),
  sourceUrl: z.string().url(),
  sourceSnapshotHash: z.string().regex(/^[a-f0-9]{64}$/),
  version: z.string().min(1),
  description: z.string().min(1),
  parameters: z.record(z.string(), z.unknown()),
}).strict();

export const runContextSchema = z.object({
  id: id,
  associationId: id,
  trigger: z.string().min(1),
  state: z.enum([
    "observe",
    "normalize",
    "match",
    "verify",
    "decide",
    "act",
    "record",
    "completed",
    "held",
    "review",
    "cancelled",
    "failed",
  ]),
  costMicro: z.number().int().nonnegative(),
  steps: z.number().int().nonnegative(),
  maxSteps: z.number().int().positive(),
  timeoutMs: z.number().int().positive(),
  cancellationRequested: z.boolean(),
  createdAt: timestamp,
  updatedAt: timestamp,
}).strict();

export const decisionReceiptSchema = z.object({
  id: id,
  runId: id,
  invoiceId: id,
  outcome: z.enum(["release", "hold", "review"]),
  reason: z.string().min(1),
  evidenceLinks: z.array(evidenceLinkSchema).min(1),
  ruleVersions: z.array(z.string().min(1)).min(1),
  missingArtifacts: z.array(z.string().min(1)),
  permittedNextAction: z.enum(["approve_for_payment", "hold", "request_documents", "review", "none"]),
  createdAt: timestamp,
}).strict();

export const sandboxActionSchema = z.object({
  id: id,
  runId: id,
  decisionId: id,
  type: z.enum(["approve_for_payment", "hold", "duplicate_block", "draft_request"]),
  idempotencyKey: z.string().min(1),
  status: z.enum(["pending", "completed", "cancelled", "failed"]),
  beforeState: z.record(z.string(), z.unknown()).optional(),
  afterState: z.record(z.string(), z.unknown()).optional(),
  createdAt: timestamp,
}).strict();

export const auditEventSchema = z.object({
  id: id,
  associationId: id,
  runId: id.optional(),
  actorType: z.enum(["user", "agent", "system"]),
  actorId: z.string().min(1),
  type: z.string().min(1),
  occurredAt: timestamp,
  inputRefs: z.array(id),
  decisionId: id.optional(),
  tool: z.string().optional(),
  outputRef: z.string().optional(),
  costMicro: z.number().int().nonnegative(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  previousHash: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  hash: z.string().regex(/^[a-f0-9]{64}$/),
}).strict();

export const connectorReceiptSchema = z.object({
  id: id,
  associationId: id,
  provider: z.enum(["tokenfactory", "treg", "keenable", "solari", "sandbox"]),
  callId: z.string().optional(),
  costMicro: z.number().int().nonnegative().optional(),
  status: z.enum(["success", "failure", "cancelled"]),
  occurredAt: timestamp,
  metadata: z.record(z.string(), z.unknown()),
}).strict();

export type SourceAnchor = z.infer<typeof sourceAnchorSchema>;
export type EvidenceLink = z.infer<typeof evidenceLinkSchema>;
export type AssociationProfile = z.infer<typeof associationProfileSchema>;
export type EvidenceDocument = z.infer<typeof evidenceDocumentSchema>;
export type ExtractedFact = z.infer<typeof extractedFactSchema>;
export type InvoiceLine = z.infer<typeof invoiceLineSchema>;
export type InvoiceRecord = z.infer<typeof invoiceRecordSchema>;
export type ContractClause = z.infer<typeof contractClauseSchema>;
export type ContractRecord = z.infer<typeof contractRecordSchema>;
export type BidRecord = z.infer<typeof bidRecordSchema>;
export type ApprovalRecord = z.infer<typeof approvalRecordSchema>;
export type VendorRecord = z.infer<typeof vendorRecordSchema>;
export type ObligationRule = z.infer<typeof obligationRuleSchema>;
export type RunContext = z.infer<typeof runContextSchema>;
export type DecisionReceipt = z.infer<typeof decisionReceiptSchema>;
export type SandboxAction = z.infer<typeof sandboxActionSchema>;
export type AuditEvent = z.infer<typeof auditEventSchema>;
export type ConnectorReceipt = z.infer<typeof connectorReceiptSchema>;
