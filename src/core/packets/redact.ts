export interface RedactionResult {
  text: string;
  counts: {
    emails: number;
    phones: number;
    paymentDetails: number;
    governmentIds: number;
  };
}

export function redactText(input: string): RedactionResult {
  const counts = { emails: 0, phones: 0, paymentDetails: 0, governmentIds: 0 };
  let text = input;

  text = text.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, () => {
    counts.emails += 1;
    return "[REDACTED_EMAIL]";
  });
  text = text.replace(/(?<!\d)(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]\d{3}[\s.-]\d{4}(?!\d)/g, () => {
    counts.phones += 1;
    return "[REDACTED_PHONE]";
  });
  text = text.replace(/(?<!\d)(?:\d[ -]?){13,19}(?!\d)/g, () => {
    counts.paymentDetails += 1;
    return "[REDACTED_PAYMENT_NUMBER]";
  });
  text = text.replace(/\b(?:routing(?:\s+number)?|account(?:\s+number)?|iban|swift|sort\s+code)\b\s*[:#]?\s*[A-Z0-9-]{6,}/gi, () => {
    counts.paymentDetails += 1;
    return "[REDACTED_PAYMENT_DETAIL]";
  });
  text = text.replace(/(?<!\d)\d{3}-\d{2}-\d{4}(?!\d)/g, () => {
    counts.governmentIds += 1;
    return "[REDACTED_GOVERNMENT_ID]";
  });

  return { text, counts };
}
