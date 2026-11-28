import { createHash, randomUUID } from "node:crypto";
import { evidenceDocumentSchema, type EvidenceDocument } from "@/core/contracts";
import { putLocalObject } from "@/storage/local/client";
import { parseCsv } from "./csv";
import { parseEmail } from "./email";
import { parsePdf, type ParsedDocument } from "./pdf";
import { parseText } from "./text";
import { validateDocument } from "./validate";

export interface IntakeResult {
  document: EvidenceDocument;
  parsed: ParsedDocument;
}

export async function intakeDocument(input: {
  associationId: string;
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
  sourceUrl?: string;
}): Promise<IntakeResult> {
  const validation = validateDocument(input.fileName, input.mimeType, input.bytes);
  if (!validation.ok) throw new Error(validation.error);
  if (input.sourceUrl && !/^https?:\/\//i.test(input.sourceUrl)) {
    throw new Error("Source URL must use HTTP or HTTPS.");
  }

  const text = new TextDecoder().decode(input.bytes);
  let parsed: ParsedDocument;
  switch (input.mimeType) {
    case "application/pdf":
      parsed = await parsePdf(input.bytes);
      break;
    case "message/rfc822":
      parsed = await parseEmail(input.bytes);
      break;
    case "text/csv":
      parsed = parseCsv(text);
      break;
    default:
      parsed = parseText(text);
  }

  const id = randomUUID();
  const extension = input.fileName.includes(".") ? input.fileName.split(".").pop() : "bin";
  const storageKey = `${input.associationId}/${id}.${extension}`;
  await putLocalObject(storageKey, input.bytes);

  const document = evidenceDocumentSchema.parse({
    id,
    associationId: input.associationId,
    kind: "other",
    fileName: input.fileName,
    mimeType: input.mimeType,
    sha256: createHash("sha256").update(input.bytes).digest("hex"),
    storageKey,
    receivedAt: new Date().toISOString(),
    sourceUrl: input.sourceUrl,
    text: parsed.text,
  });

  return { document, parsed };
}
