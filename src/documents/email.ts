import { simpleParser } from "mailparser";
import type { ParsedDocument } from "./pdf";

export async function parseEmail(bytes: Uint8Array): Promise<ParsedDocument> {
  const message = await simpleParser(Buffer.from(bytes), {
    skipHtmlToText: false,
    skipTextLinks: true,
    skipImageLinks: true,
  });

  const text = (message.text ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!text) {
    throw new Error("Email has no readable plain-text body.");
  }

  return { text };
}
