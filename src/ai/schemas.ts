import { z } from "zod";

const anchorSchema = z.object({
  kind: z.enum(["page", "line", "cell", "message", "section"]),
  locator: z.string().min(1),
  quote: z.string().min(1),
}).strict();

const payloadSchema = z.object({
  invoiceNumber: z.string().optional(),
  vendorName: z.string().optional(),
  totalCents: z.number().int().nonnegative().optional(),
  description: z.string().optional(),
  amountCents: z.number().int().nonnegative().optional(),
  clauseKind: z.string().optional(),
  text: z.string().optional(),
  project: z.string().optional(),
  outcome: z.string().optional(),
  annualValueCents: z.number().int().nonnegative().optional(),
}).strict();

export const modelExtractionSchema = z.object({
  facts: z.array(z.object({
    type: z.enum([
      "invoice_header",
      "invoice_line",
      "contract_clause",
      "bid_total",
      "approval",
      "vendor",
      "budget",
      "statute_rule",
    ]),
    payload: payloadSchema,
    anchors: z.array(anchorSchema).min(1),
    confidence: z.number().min(0).max(1),
  }).strict()).min(1),
}).strict();

export type ModelExtraction = z.infer<typeof modelExtractionSchema>;
