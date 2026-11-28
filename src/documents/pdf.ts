export interface ParsedPage {
  page: number;
  text: string;
}

export interface ParsedDocument {
  text: string;
  pages?: ParsedPage[];
  rows?: Record<string, string>[];
}

export async function parsePdf(bytes: Uint8Array): Promise<ParsedDocument> {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = getDocument({ data: bytes, useSystemFonts: true });
  const pdf = await task.promise;
  const pages: ParsedPage[] = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    pages.push({ page: pageNumber, text });
  }

  await task.destroy();
  return { text: pages.map((page) => page.text).join("\n\n"), pages };
}
