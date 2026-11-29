"use client";

import { useState } from "react";
import type { EvidenceDocumentView, EvidenceFactView, EvidenceLinkView } from "@/workspace/evidence-data";
import { EvidenceLink } from "./evidence-link";
import { ExtractedFacts } from "./extracted-facts";
import { SourceExcerpt } from "./source-excerpt";

export function EvidenceReader({
  documents,
  facts,
  links,
  missingEvidence,
  initialDocumentId,
}: {
  documents: readonly EvidenceDocumentView[];
  facts: readonly EvidenceFactView[];
  links: readonly EvidenceLinkView[];
  missingEvidence: readonly string[];
  initialDocumentId?: string;
}) {
  const [selectedId, setSelectedId] = useState(initialDocumentId ?? documents[0]?.id);
  const selected = documents.find((document) => document.id === selectedId) ?? documents[0];

  return (
    <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)_320px]">
      <nav aria-label="Evidence documents" className="space-y-1">
        {documents.map((document) => (
          <button
            key={document.id}
            type="button"
            onClick={() => setSelectedId(document.id)}
            aria-controls="evidence-source"
            aria-pressed={selected?.id === document.id}
            className={`block w-full border px-3 py-2 text-left text-xs ${selected?.id === document.id ? "border-[var(--evidence)] bg-[var(--evidence-bg)]" : "border-[var(--rule)]"}`}
          >
            {document.label}
          </button>
        ))}
      </nav>

      <section id="evidence-source" aria-live="polite" className="min-w-0 space-y-5">
        <SourceExcerpt label={selected?.label ?? "Source"} quote={selected?.text ?? ""} url={selected?.url} />
        <div>
          <h3 className="text-sm font-semibold">Extracted facts</h3>
          <div className="mt-3"><ExtractedFacts facts={facts.filter((fact) => fact.documentId === selected?.id)} /></div>
        </div>
      </section>

      <aside className="space-y-4">
        <h3 className="text-sm font-semibold">Decision thread</h3>
        {links.map((link) => <EvidenceLink key={link.id} {...link} />)}
        <section aria-label="Missing evidence" className="border border-dashed border-[var(--hold)] bg-[var(--hold-bg)] p-3">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--hold)]">Missing evidence</h4>
          <ul className="mt-2 space-y-2 text-sm">
            {missingEvidence.length > 0
              ? missingEvidence.map((item) => <li key={item}>{item}</li>)
              : <li>No required artifact is missing.</li>}
          </ul>
        </section>
      </aside>
    </div>
  );
}
