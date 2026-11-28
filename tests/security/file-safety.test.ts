import { describe, expect, it } from "vitest";
import { parseEmail } from "@/documents/email";
import { intakeDocument } from "@/documents/intake";
import { MAX_DOCUMENT_BYTES, validateDocument } from "@/documents/validate";
import { evidenceDocumentSchema } from "@/core/contracts";

const encoder = new TextEncoder();

describe("file and link safety", () => {
  it("rejects executable, empty, oversized, and mismatched files", () => {
    expect(validateDocument("payload.html", "text/html", encoder.encode("<script>alert(1)</script>")).ok).toBe(false);
    expect(validateDocument("empty.txt", "text/plain", new Uint8Array()).ok).toBe(false);
    expect(validateDocument("large.txt", "text/plain", new Uint8Array(MAX_DOCUMENT_BYTES + 1)).ok).toBe(false);
    expect(validateDocument("invoice.exe", "application/pdf", encoder.encode("%PDF-")).ok).toBe(false);
  });

  it("does not execute or accept HTML-only email scripts", async () => {
    const raw = [
      "From: vendor@example.test",
      "To: treasurer@example.test",
      "Subject: Invoice",
      "MIME-Version: 1.0",
      "Content-Type: text/html; charset=utf-8",
      "",
      "<html><body><script>alert(1)</script></body></html>",
    ].join("\r\n");
    await expect(parseEmail(encoder.encode(raw))).rejects.toThrow("no readable plain-text body");
  });

  it("rejects non-HTTP source URLs at intake and contract validation", async () => {
    await expect(intakeDocument({
      associationId: "security-association",
      fileName: "invoice.txt",
      mimeType: "text/plain",
      bytes: encoder.encode("Invoice total: $200"),
      sourceUrl: "javascript:alert(1)",
    })).rejects.toThrow("HTTP or HTTPS");
    const parsed = evidenceDocumentSchema.safeParse({
      id: "doc",
      associationId: "assoc",
      kind: "other",
      fileName: "invoice.txt",
      mimeType: "text/plain",
      sha256: "a".repeat(64),
      storageKey: "test",
      receivedAt: "2026-11-28T00:00:00Z",
      sourceUrl: "javascript:alert(1)",
    });
    expect(parsed.success).toBe(false);
  });
});
