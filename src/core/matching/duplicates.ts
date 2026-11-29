import type { InvoiceRecord } from "@/core/contracts";

export function findDuplicateInvoice(
  invoice: InvoiceRecord,
  existingInvoices: InvoiceRecord[],
): InvoiceRecord | undefined {
  const canonical = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const invoiceNumber = canonical(invoice.invoiceNumber);
  return existingInvoices.find((candidate) => {
    if (candidate.id === invoice.id || candidate.vendorId !== invoice.vendorId || candidate.totalCents !== invoice.totalCents) return false;
    if (candidate.duplicateKey === invoice.duplicateKey) return true;
    const candidateNumber = canonical(candidate.invoiceNumber);
    const lengthDifference = Math.abs(candidateNumber.length - invoiceNumber.length);
    return lengthDifference > 0 && lengthDifference <= 2 &&
      (candidateNumber.startsWith(invoiceNumber) || invoiceNumber.startsWith(candidateNumber));
  });
}
