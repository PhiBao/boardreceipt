import { chromium } from "@playwright/test";
import { describe, expect, it } from "vitest";
import { parseCsv } from "@/documents/csv";
import { parseEmail } from "@/documents/email";
import { intakeDocument } from "@/documents/intake";
import { parsePdf } from "@/documents/pdf";
import { parseText } from "@/documents/text";
import { validateDocument } from "@/documents/validate";

const encoder = new TextEncoder();

describe("document intake", () => {
  it("parses plain text and markdown", () => {
    expect(parseText("Invoice total: $200").text).toBe("Invoice total: $200");
  });

  it("parses CSV rows", () => {
    const parsed = parseCsv("vendor,amount\nGreen Landscaping,200\n");
    expect(parsed.rows).toEqual([{ vendor: "Green Landscaping", amount: "200" }]);
  });

  it("parses an RFC 822 email", async () => {
    const raw = [
      "From: vendor@example.test",
      "To: treasurer@example.test",
      "Subject: Invoice 1042",
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=utf-8",
      "",
      "Please pay invoice 1042 for $200.",
    ].join("\r\n");
    const parsed = await parseEmail(encoder.encode(raw));
    expect(parsed.text).toContain("invoice 1042");
  });

  it("parses a generated PDF with page provenance", async () => {
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage();
      await page.setContent("<h1>Invoice 1042</h1><p>Landscaping service: $200</p>");
      const bytes = await page.pdf();
      const parsed = await parsePdf(new Uint8Array(bytes));
      expect(parsed.text).toContain("Invoice 1042");
      expect(parsed.pages?.[0]?.page).toBe(1);
    } finally {
      await browser.close();
    }
  });

  it("rejects a file with a mismatched signature", () => {
    const result = validateDocument("invoice.pdf", "application/pdf", encoder.encode("not a pdf"));
    expect(result.ok).toBe(false);
  });

  it("stores original bytes and a content hash", async () => {
    const bytes = encoder.encode("Invoice total: $200");
    const result = await intakeDocument({
      associationId: "test-association",
      fileName: "invoice.txt",
      mimeType: "text/plain",
      bytes,
    });
    expect(result.document.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(result.document.text).toContain("$200");
    expect(result.parsed.text).toContain("$200");
  });
});
