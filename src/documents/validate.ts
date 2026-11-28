export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

const allowedTypes: Record<string, string[]> = {
  "application/pdf": [".pdf"],
  "message/rfc822": [".eml"],
  "text/csv": [".csv"],
  "text/plain": [".txt", ".md"],
  "text/markdown": [".md"],
};

export function validateDocument(fileName: string, mimeType: string, bytes: Uint8Array): { ok: true } | { ok: false; error: string } {
  if (bytes.byteLength === 0) return { ok: false, error: "File is empty." };
  if (bytes.byteLength > MAX_DOCUMENT_BYTES) return { ok: false, error: "File exceeds the 10 MB limit." };

  const extensions = allowedTypes[mimeType];
  if (!extensions) return { ok: false, error: `Unsupported MIME type: ${mimeType}` };
  if (!extensions.some((extension) => fileName.toLowerCase().endsWith(extension))) {
    return { ok: false, error: `File extension does not match ${mimeType}.` };
  }

  if (mimeType === "application/pdf") {
    const header = new TextDecoder().decode(bytes.slice(0, 5));
    if (header !== "%PDF-") return { ok: false, error: "PDF signature is missing." };
  }

  return { ok: true };
}
