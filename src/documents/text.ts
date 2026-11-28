import type { ParsedDocument } from "./pdf";

export function parseText(text: string): ParsedDocument {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) throw new Error("Text document is empty.");
  return { text: normalized };
}
