import type { DecisionReceipt } from "@/core/contracts";

export function renderDecisionReceipt(receipt: DecisionReceipt): string {
  const evidence = receipt.evidenceLinks.map((link, index) =>
    `${index + 1}. **${link.relation.toUpperCase()}** — ${link.note ?? "Evidence"}\n   - Source: ${link.source.documentId} · ${link.source.kind} · ${link.source.locator}\n   - Quote: “${link.source.quote}”`,
  ).join("\n");

  return [
    `# Decision ${receipt.id}`,
    "",
    `**Outcome:** ${receipt.outcome.toUpperCase()}`,
    `**Invoice:** ${receipt.invoiceId}`,
    `**Run:** ${receipt.runId}`,
    `**Created:** ${receipt.createdAt}`,
    "",
    receipt.reason,
    "",
    "## Rule versions",
    ...receipt.ruleVersions.map((version) => `- ${version}`),
    "",
    "## Missing artifacts",
    ...(receipt.missingArtifacts.length > 0 ? receipt.missingArtifacts.map((item) => `- ${item}`) : ["- None"]),
    "",
    "## Evidence",
    evidence || "No evidence links.",
    "",
    `**Permitted next action:** ${receipt.permittedNextAction}`,
  ].join("\n");
}
