import { describe, expect, it } from "vitest";
import type { DecisionReceipt } from "@/core/contracts";
import { canExportBoardPacket, renderBoardPacket, type BoardPacketInput } from "@/core/packets/export";
import { redactText } from "@/core/packets/redact";

const receipt: DecisionReceipt = {
  id: "decision-1",
  runId: "run-1",
  invoiceId: "invoice-1",
  outcome: "hold",
  reason: "Board approval is missing.",
  evidenceLinks: [{
    id: "evidence-1",
    source: { documentId: "doc-1", kind: "line", locator: "1", quote: "Emergency work requires approval." },
    relation: "requires",
    ruleVersion: "2026-720.303",
    note: "Approval record required.",
  }],
  ruleVersions: ["2026-720.303"],
  missingArtifacts: ["Board approval"],
  permittedNextAction: "request_documents",
  createdAt: "2026-11-28T00:00:00Z",
};

function input(): BoardPacketInput {
  return {
    associationName: "Cedar Trace HOA",
    agendaItem: "Review invoice INV-1",
    invoice: {
      id: "invoice-1",
      number: "INV/1",
      vendorName: "Green Landscaping",
      totalCents: 1_000,
      issuedAt: "2026-11-01T00:00:00Z",
      dueAt: "2026-12-01T00:00:00Z",
      lines: [{ description: "Emergency tree removal", amountCents: 1_000 }],
    },
    receipt,
    sources: [{
      id: "doc-1",
      label: "Contract",
      kind: "contract",
      sha256: "a".repeat(64),
      sourceUrl: "https://flsenate.gov/Laws/Statutes/2026/720.303",
      text: "Contact treasurer@example.test at (555) 010-1234. Card 4111 1111 1111 1111. Routing: 021000021.",
    }],
  };
}

describe("board packet", () => {
  it("is deterministic and PDF-ready Markdown", () => {
    const first = renderBoardPacket(input());
    expect(first.markdown).toBe(renderBoardPacket(input()).markdown);
    expect(first.markdown).toContain("# Board packet: INV/1");
    expect(first.markdown).toContain("**Status: DRAFT — not a payment authorization.**");
    expect(first.markdown).toContain("## Source appendix");
    expect(first.filename).toBe("board-packet-INV-1.md");
  });

  it("redacts protected fields and preserves source links", () => {
    const { markdown } = renderBoardPacket(input());
    expect(markdown).not.toContain("treasurer@example.test");
    expect(markdown).not.toContain("(555) 010-1234");
    expect(markdown).not.toContain("4111 1111 1111 1111");
    expect(markdown).not.toContain("021000021");
    expect(markdown).toContain("[REDACTED_EMAIL]");
    expect(markdown).toContain("[REDACTED_PHONE]");
    expect(markdown).toContain("[REDACTED_PAYMENT_NUMBER]");
    expect(markdown).toContain("https://flsenate.gov/Laws/Statutes/2026/720.303");
  });

  it("omits privileged source records", () => {
    const value = input();
    value.sources.push({
      id: "doc-privileged",
      label: "Counsel memo",
      kind: "other",
      sha256: "b".repeat(64),
      text: "ATTORNEY-CLIENT PRIVILEGED: secret strategy",
      privileged: true,
    });
    const { markdown } = renderBoardPacket(value);
    expect(markdown).not.toContain("secret strategy");
    expect(markdown).toContain("1 restricted source record(s) omitted");
  });

  it("blocks viewer exports and allows board roles", () => {
    expect(canExportBoardPacket("viewer")).toBe(false);
    expect(canExportBoardPacket("board_member")).toBe(true);
    expect(canExportBoardPacket("treasurer")).toBe(true);
    expect(canExportBoardPacket("admin")).toBe(true);
  });

  it("redacts government identifiers", () => {
    const result = redactText("SSN 123-45-6789");
    expect(result.counts.governmentIds).toBe(1);
    expect(result.text).not.toContain("123-45-6789");
  });
});
