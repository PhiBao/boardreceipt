export const failureCodes = [
  "empty",
  "parser_failure",
  "model_refusal",
  "provider_outage",
  "storage_failure",
  "role_denied",
  "duplicate_blocked",
  "evidence_conflict",
  "stale_source",
  "low_confidence",
  "cancelled",
] as const;

export type FailureCode = (typeof failureCodes)[number];

export interface FailureState {
  code: FailureCode;
  title: string;
  message: string;
  traceId: string;
  safeNextStep: string;
  blocksRelease: true;
}

const definitions: Record<FailureCode, Omit<FailureState, "code" | "traceId" | "blocksRelease">> = {
  empty: {
    title: "No evidence yet",
    message: "There is no source document to compare. A release decision cannot be made.",
    safeNextStep: "Add the invoice and its contract, bid, or approval record.",
  },
  parser_failure: {
    title: "Document could not be read",
    message: "The file was rejected or its text could not be extracted. No facts were invented.",
    safeNextStep: "Re-upload a valid PDF, EML, CSV, TXT, or Markdown file.",
  },
  model_refusal: {
    title: "Extraction needs review",
    message: "The model declined or returned no usable structured facts. Demo extraction was not substituted in live mode.",
    safeNextStep: "Review the source manually or retry when the provider is healthy.",
  },
  provider_outage: {
    title: "Verification provider unavailable",
    message: "A sponsor or model provider did not return a receipt. Verification is incomplete.",
    safeNextStep: "Retry later; keep the invoice on hold or in review.",
  },
  storage_failure: {
    title: "Evidence was not saved",
    message: "The source could not be stored reliably, so the run stopped before any sandbox action.",
    safeNextStep: "Check storage availability and retry the run.",
  },
  role_denied: {
    title: "Action not permitted",
    message: "The signed-in role cannot perform this operation. No state was changed.",
    safeNextStep: "Ask an association administrator to review the request.",
  },
  duplicate_blocked: {
    title: "Duplicate blocked",
    message: "This invoice matches an existing vendor and invoice-number key. No second approval is permitted.",
    safeNextStep: "Compare the original receipt; no further payment action is allowed.",
  },
  evidence_conflict: {
    title: "Conflicting evidence",
    message: "Two sources disagree. The deterministic policy does not choose one silently.",
    safeNextStep: "Request the governing record and send the case for review.",
  },
  stale_source: {
    title: "Source snapshot is stale",
    message: "The cited rule or public record changed after this decision. The past receipt is preserved, not rewritten.",
    safeNextStep: "Request a source refresh and review the affected rule version.",
  },
  low_confidence: {
    title: "Low-confidence match",
    message: "The evidence match is incomplete or ambiguous. A confidence score cannot override a failed rule.",
    safeNextStep: "Compare the cited sources and confirm the contract or approval manually.",
  },
  cancelled: {
    title: "Run cancelled",
    message: "The stop request was recorded before the pending action completed. No later action ran.",
    safeNextStep: "Review the audit trace before starting a new run.",
  },
};

export function mapFailure(input: { code: FailureCode; traceId: string }): FailureState {
  const traceId = input.traceId.trim();
  if (!traceId || traceId.length > 128) throw new Error("A trace ID is required.");
  return { code: input.code, ...definitions[input.code], traceId, blocksRelease: true };
}
