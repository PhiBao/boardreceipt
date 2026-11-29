import { z } from "zod";

const anchorSchema = z.object({
  kind: z.enum(["page", "line", "cell", "message", "section"]),
  locator: z.string().min(1),
  quote: z.string().min(1),
}).strict();

const factShape = {
  anchors: z.array(anchorSchema).min(1),
  confidence: z.number().min(0).max(1),
};

export const documentClassificationSchema = z.object({
  kind: z.enum(["invoice", "contract", "bid", "approval", "minutes", "budget", "vendor", "statute", "other"]),
  hoaRelevant: z.boolean(),
  confidence: z.number().min(0).max(1),
  reason: z.string().min(1),
}).strict();

export type DocumentClassification = z.infer<typeof documentClassificationSchema>;

export const modelExtractionSchema = z.object({
  facts: z.array(z.discriminatedUnion("type", [
    z.object({
      type: z.literal("invoice_header"),
      payload: z.object({
        invoiceNumber: z.string().nullish(),
        vendorName: z.string().nullish(),
        vendorDomain: z.string().nullish(),
        issuedAt: z.string().nullish(),
        dueAt: z.string().nullish(),
        totalCents: z.number().int().nonnegative().nullish(),
      }).strict(),
      ...factShape,
    }).strict(),
    z.object({
      type: z.literal("invoice_line"),
      payload: z.object({
        description: z.string().nullish(),
        amountCents: z.number().int().nonnegative().nullish(),
      }).strict(),
      ...factShape,
    }).strict(),
    z.object({
      type: z.literal("contract_header"),
      payload: z.object({
        title: z.string().nullish(),
        vendorName: z.string().nullish(),
        effectiveAt: z.string().nullish(),
        expiresAt: z.string().nullish(),
        bidRequirement: z.enum(["required", "exempt", "unknown"]).nullish(),
        bidExceptionReason: z.string().nullish(),
      }).strict(),
      ...factShape,
    }).strict(),
    z.object({
      type: z.literal("contract_clause"),
      payload: z.object({
        clauseKind: z.enum(["scope", "rate", "exclusion", "term", "bid_threshold", "approval"]).nullish(),
        text: z.string().nullish(),
        annualValueCents: z.number().int().nonnegative().nullish(),
      }).strict(),
      ...factShape,
    }).strict(),
    z.object({
      type: z.literal("bid_total"),
      payload: z.object({
        project: z.string().nullish(),
        vendorName: z.string().nullish(),
        amountCents: z.number().int().nonnegative().nullish(),
        receivedAt: z.string().nullish(),
        status: z.enum(["submitted", "accepted", "rejected"]).nullish(),
      }).strict(),
      ...factShape,
    }).strict(),
    z.object({
      type: z.literal("approval"),
      payload: z.object({
        outcome: z.enum(["approved", "rejected", "not_found"]).nullish(),
        text: z.string().nullish(),
        meetingAt: z.string().nullish(),
        invoiceNumber: z.string().nullish(),
        approvedAmountCents: z.number().int().nonnegative().nullish(),
      }).strict(),
      ...factShape,
    }).strict(),
    z.object({
      type: z.literal("vendor"),
      payload: z.object({
        vendorName: z.string().nullish(),
        domain: z.string().nullish(),
      }).strict(),
      ...factShape,
    }).strict(),
    z.object({
      type: z.literal("budget"),
      payload: z.object({
        category: z.string().nullish(),
        annualValueCents: z.number().int().nonnegative().nullish(),
        totalCents: z.number().int().nonnegative().nullish(),
      }).strict(),
      ...factShape,
    }).strict(),
    z.object({
      type: z.literal("statute_rule"),
      payload: z.object({
        text: z.string().nullish(),
      }).strict(),
      ...factShape,
    }).strict(),
  ])).min(1),
}).strict();

export type ModelExtraction = z.infer<typeof modelExtractionSchema>;
