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

export const modelExtractionSchema = z.object({
  facts: z.array(z.discriminatedUnion("type", [
    z.object({
      type: z.literal("invoice_header"),
      payload: z.object({
        invoiceNumber: z.string().nullish(),
        vendorName: z.string().nullish(),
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
        amountCents: z.number().int().nonnegative().nullish(),
      }).strict(),
      ...factShape,
    }).strict(),
    z.object({
      type: z.literal("approval"),
      payload: z.object({
        outcome: z.enum(["approved", "rejected", "not_found"]).nullish(),
        text: z.string().nullish(),
      }).strict(),
      ...factShape,
    }).strict(),
    z.object({
      type: z.literal("vendor"),
      payload: z.object({
        vendorName: z.string().nullish(),
      }).strict(),
      ...factShape,
    }).strict(),
    z.object({
      type: z.literal("budget"),
      payload: z.object({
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
