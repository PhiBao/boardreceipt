import {
  bigint,
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const createdAt = timestamp("created_at", { withTimezone: true, mode: "string" }).notNull();
const occurredAt = timestamp("occurred_at", { withTimezone: true, mode: "string" }).notNull();

export const associations = pgTable("associations", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  jurisdiction: text("jurisdiction").notNull().default("FL"),
  parcelCount: integer("parcel_count").notNull(),
  annualBudgetCents: bigint("annual_budget_cents", { mode: "number" }).notNull(),
  status: text("status").notNull().default("active"),
  createdAt,
});

export const associationControls = pgTable("association_controls", {
  associationId: text("association_id").primaryKey().references(() => associations.id, { onDelete: "cascade" }),
  inboxPaused: boolean("inbox_paused").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }).notNull(),
});

export const memberships = pgTable("memberships", {
  id: text("id").primaryKey(),
  associationId: text("association_id").notNull().references(() => associations.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull(),
  role: text("role").notNull(),
  createdAt,
}, (table) => [uniqueIndex("memberships_association_user_unique").on(table.associationId, table.userId)]);

export const documents = pgTable("documents", {
  id: text("id").primaryKey(),
  associationId: text("association_id").notNull().references(() => associations.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  fileName: text("file_name").notNull(),
  mimeType: text("mime_type").notNull(),
  sha256: text("sha256").notNull(),
  storageKey: text("storage_key").notNull(),
  receivedAt: occurredAt,
  sourceUrl: text("source_url"),
  text: text("text"),
  createdAt,
}, (table) => [index("documents_association_kind_idx").on(table.associationId, table.kind)]);

export const facts = pgTable("facts", {
  id: text("id").primaryKey(),
  associationId: text("association_id").notNull().references(() => associations.id, { onDelete: "cascade" }),
  documentId: text("document_id").notNull().references(() => documents.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  payload: jsonb("payload").notNull(),
  anchors: jsonb("anchors").notNull(),
  confidence: doublePrecision("confidence").notNull(),
  extractorVersion: text("extractor_version").notNull(),
  createdAt,
}, (table) => [index("facts_document_idx").on(table.documentId)]);

export const vendors = pgTable("vendors", {
  id: text("id").primaryKey(),
  associationId: text("association_id").notNull().references(() => associations.id, { onDelete: "cascade" }),
  legalName: text("legal_name").notNull(),
  domain: text("domain"),
  licenseStatus: text("license_status").notNull().default("unknown"),
  sourceEvidenceIds: jsonb("source_evidence_ids").notNull().default([]),
  lastVerifiedAt: timestamp("last_verified_at", { withTimezone: true, mode: "string" }),
  verificationMode: text("verification_mode"),
  verificationStatus: text("verification_status"),
  createdAt,
}, (table) => [index("vendors_association_idx").on(table.associationId)]);

export const invoices = pgTable("invoices", {
  id: text("id").primaryKey(),
  associationId: text("association_id").notNull().references(() => associations.id, { onDelete: "cascade" }),
  vendorId: text("vendor_id").notNull().references(() => vendors.id),
  invoiceNumber: text("invoice_number").notNull(),
  issuedAt: timestamp("issued_at", { withTimezone: true, mode: "string" }).notNull(),
  dueAt: timestamp("due_at", { withTimezone: true, mode: "string" }).notNull(),
  totalCents: bigint("total_cents", { mode: "number" }).notNull(),
  sourceDocumentId: text("source_document_id").notNull().references(() => documents.id),
  duplicateKey: text("duplicate_key").notNull(),
  createdAt,
}, (table) => [
  index("invoices_duplicate_key_idx").on(table.duplicateKey),
  index("invoices_association_vendor_idx").on(table.associationId, table.vendorId),
]);

export const invoiceLines = pgTable("invoice_lines", {
  id: text("id").primaryKey(),
  invoiceId: text("invoice_id").notNull().references(() => invoices.id, { onDelete: "cascade" }),
  description: text("description").notNull(),
  amountCents: bigint("amount_cents", { mode: "number" }).notNull(),
  sourceAnchor: jsonb("source_anchor").notNull(),
}, (table) => [index("invoice_lines_invoice_idx").on(table.invoiceId)]);

export const contracts = pgTable("contracts", {
  id: text("id").primaryKey(),
  associationId: text("association_id").notNull().references(() => associations.id, { onDelete: "cascade" }),
  vendorId: text("vendor_id").notNull().references(() => vendors.id),
  title: text("title").notNull(),
  effectiveAt: timestamp("effective_at", { withTimezone: true, mode: "string" }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true, mode: "string" }),
  annualValueCents: bigint("annual_value_cents", { mode: "number" }),
  bidRequirement: text("bid_requirement").notNull().default("unknown"),
  bidExceptionReason: text("bid_exception_reason"),
  sourceDocumentId: text("source_document_id").notNull().references(() => documents.id),
  createdAt,
}, (table) => [index("contracts_association_vendor_idx").on(table.associationId, table.vendorId)]);

export const contractClauses = pgTable("contract_clauses", {
  id: text("id").primaryKey(),
  contractId: text("contract_id").notNull().references(() => contracts.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  text: text("text").notNull(),
  sourceAnchor: jsonb("source_anchor").notNull(),
}, (table) => [index("contract_clauses_contract_idx").on(table.contractId)]);

export const bids = pgTable("bids", {
  id: text("id").primaryKey(),
  associationId: text("association_id").notNull().references(() => associations.id, { onDelete: "cascade" }),
  vendorId: text("vendor_id").notNull().references(() => vendors.id),
  project: text("project").notNull(),
  amountCents: bigint("amount_cents", { mode: "number" }).notNull(),
  receivedAt: occurredAt,
  status: text("status").notNull().default("submitted"),
  sourceDocumentId: text("source_document_id").notNull().references(() => documents.id),
  sourceAnchor: jsonb("source_anchor").notNull(),
  createdAt,
}, (table) => [index("bids_association_project_idx").on(table.associationId, table.project)]);

export const approvals = pgTable("approvals", {
  id: text("id").primaryKey(),
  associationId: text("association_id").notNull().references(() => associations.id, { onDelete: "cascade" }),
  meetingAt: occurredAt,
  motion: text("motion").notNull(),
  outcome: text("outcome").notNull(),
  invoiceNumber: text("invoice_number"),
  approvedAmountCents: bigint("approved_amount_cents", { mode: "number" }),
  sourceDocumentId: text("source_document_id").notNull().references(() => documents.id),
  sourceAnchor: jsonb("source_anchor").notNull(),
  createdAt,
}, (table) => [index("approvals_association_idx").on(table.associationId)]);

export const rules = pgTable("rules", {
  id: text("id").notNull(),
  jurisdiction: text("jurisdiction").notNull().default("FL"),
  sourceUrl: text("source_url").notNull(),
  sourceSnapshotHash: text("source_snapshot_hash").notNull(),
  version: text("version").notNull(),
  description: text("description").notNull(),
  parameters: jsonb("parameters").notNull().default({}),
  active: boolean("active").notNull().default(true),
  createdAt,
}, (table) => [
  primaryKey({ columns: [table.id, table.version] }),
  index("rules_source_url_idx").on(table.sourceUrl),
]);

export const reviewTasks = pgTable("review_tasks", {
  id: text("id").primaryKey(),
  associationId: text("association_id").notNull().references(() => associations.id, { onDelete: "cascade" }),
  ruleId: text("rule_id").notNull(),
  ruleVersion: text("rule_version").notNull(),
  previousHash: text("previous_hash").notNull(),
  observedHash: text("observed_hash").notNull(),
  sourceUrl: text("source_url").notNull(),
  status: text("status").notNull().default("open"),
  createdAt,
  resolvedAt: timestamp("resolved_at", { withTimezone: true, mode: "string" }),
}, (table) => [
  uniqueIndex("review_tasks_change_unique").on(table.associationId, table.ruleId, table.ruleVersion, table.observedHash),
  index("review_tasks_association_status_idx").on(table.associationId, table.status),
]);

export const evidenceLinks = pgTable("evidence_links", {
  id: text("id").primaryKey(),
  associationId: text("association_id").notNull().references(() => associations.id, { onDelete: "cascade" }),
  decisionId: text("decision_id"),
  sourceAnchor: jsonb("source_anchor").notNull(),
  relation: text("relation").notNull(),
  ruleId: text("rule_id"),
  ruleVersion: text("rule_version"),
  note: text("note"),
  createdAt,
}, (table) => [index("evidence_links_association_decision_idx").on(table.associationId, table.decisionId)]);

export const runs = pgTable("runs", {
  id: text("id").primaryKey(),
  associationId: text("association_id").notNull().references(() => associations.id, { onDelete: "cascade" }),
  trigger: text("trigger").notNull(),
  state: text("state").notNull().default("observe"),
  costMicro: bigint("cost_micro", { mode: "number" }).notNull().default(0),
  steps: integer("steps").notNull().default(0),
  maxSteps: integer("max_steps").notNull().default(50),
  timeoutMs: integer("timeout_ms").notNull().default(90_000),
  cancellationRequested: boolean("cancellation_requested").notNull().default(false),
  cancellationActor: text("cancellation_actor"),
  cancellationReason: text("cancellation_reason"),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true, mode: "string" }),
  createdAt,
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }).notNull(),
}, (table) => [index("runs_association_state_idx").on(table.associationId, table.state)]);

export const inboxItems = pgTable("inbox_items", {
  id: text("id").primaryKey(),
  sequence: bigint("sequence", { mode: "number" }).notNull(),
  associationId: text("association_id").notNull().references(() => associations.id, { onDelete: "cascade" }),
  runId: text("run_id").notNull().unique().references(() => runs.id, { onDelete: "cascade" }),
  documentId: text("document_id").references(() => documents.id, { onDelete: "set null" }),
  fileName: text("file_name").notNull(),
  mimeType: text("mime_type").notNull(),
  sha256: text("sha256").notNull(),
  storageKey: text("storage_key").notNull(),
  sourceKey: text("source_key").unique(),
  status: text("status").notNull().default("pending"),
  claimedAt: timestamp("claimed_at", { withTimezone: true, mode: "string" }),
  completedAt: timestamp("completed_at", { withTimezone: true, mode: "string" }),
  error: text("error"),
  createdAt,
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }).notNull(),
}, (table) => [
  uniqueIndex("inbox_items_association_sha_unique").on(table.associationId, table.sha256),
  index("inbox_items_association_status_idx").on(table.associationId, table.status, table.createdAt),
  index("inbox_items_run_idx").on(table.runId),
]);

export const decisions = pgTable("decisions", {
  id: text("id").primaryKey(),
  runId: text("run_id").notNull().references(() => runs.id, { onDelete: "cascade" }),
  invoiceId: text("invoice_id").notNull().references(() => invoices.id),
  outcome: text("outcome").notNull(),
  reason: text("reason").notNull(),
  evidenceLinks: jsonb("evidence_links").notNull(),
  ruleVersions: jsonb("rule_versions").notNull(),
  missingArtifacts: jsonb("missing_artifacts").notNull().default([]),
  permittedNextAction: text("permitted_next_action").notNull(),
  createdAt,
}, (table) => [index("decisions_run_idx").on(table.runId)]);

export const actions = pgTable("actions", {
  id: text("id").primaryKey(),
  runId: text("run_id").notNull().references(() => runs.id, { onDelete: "cascade" }),
  decisionId: text("decision_id").notNull().references(() => decisions.id),
  type: text("type").notNull(),
  idempotencyKey: text("idempotency_key").notNull(),
  status: text("status").notNull().default("pending"),
  beforeState: jsonb("before_state"),
  afterState: jsonb("after_state"),
  createdAt,
}, (table) => [uniqueIndex("actions_run_idempotency_unique").on(table.runId, table.idempotencyKey)]);

export const auditEvents = pgTable("audit_events", {
  id: text("id").primaryKey(),
  associationId: text("association_id").notNull().references(() => associations.id, { onDelete: "cascade" }),
  runId: text("run_id"),
  actorType: text("actor_type").notNull(),
  actorId: text("actor_id").notNull(),
  type: text("type").notNull(),
  occurredAt: occurredAt,
  inputRefs: jsonb("input_refs").notNull().default([]),
  decisionId: text("decision_id"),
  tool: text("tool"),
  outputRef: text("output_ref"),
  costMicro: bigint("cost_micro", { mode: "number" }).notNull().default(0),
  metadata: jsonb("metadata").notNull().default({}),
  previousHash: text("previous_hash"),
  hash: text("hash").notNull(),
  createdAt,
}, (table) => [
  uniqueIndex("audit_events_hash_unique").on(table.hash),
  index("audit_events_association_time_idx").on(table.associationId, table.occurredAt),
]);

export const connectorReceipts = pgTable("connector_receipts", {
  id: text("id").primaryKey(),
  associationId: text("association_id").notNull().references(() => associations.id, { onDelete: "cascade" }),
  runId: text("run_id"),
  provider: text("provider").notNull(),
  callId: text("call_id"),
  costMicro: bigint("cost_micro", { mode: "number" }),
  status: text("status").notNull(),
  occurredAt: occurredAt,
  metadata: jsonb("metadata").notNull().default({}),
  createdAt,
}, (table) => [index("connector_receipts_run_idx").on(table.runId)]);

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt,
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }).notNull(),
}, (table) => [uniqueIndex("user_email_unique").on(table.email)]);

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  token: text("token").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true, mode: "string" }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt,
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }).notNull(),
}, (table) => [
  uniqueIndex("session_token_unique").on(table.token),
  index("session_user_idx").on(table.userId),
]);

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true, mode: "string" }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true, mode: "string" }),
  scope: text("scope"),
  idToken: text("id_token"),
  password: text("password"),
  createdAt,
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }).notNull(),
}, (table) => [
  uniqueIndex("account_provider_account_unique").on(table.providerId, table.accountId),
  index("account_user_idx").on(table.userId),
]);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true, mode: "string" }).notNull(),
  createdAt,
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }).notNull(),
}, (table) => [index("verification_identifier_idx").on(table.identifier)]);
