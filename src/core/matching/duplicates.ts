import type { InvoiceRecord } from "@/core/contracts";

export function findDuplicateInvoice(
  invoice: InvoiceRecord,
  existingInvoices: InvoiceRecord[],
): InvoiceRecord | undefined {
  return existingInvoices.find(
    (candidate) => candidate.id !== invoice.id && candidate.duplicateKey === invoice.duplicateKey,
  );
}
