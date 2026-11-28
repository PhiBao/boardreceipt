import Papa from "papaparse";
import type { ParsedDocument } from "./pdf";

export function parseCsv(text: string): ParsedDocument {
  const result = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (header) => header.trim(),
  });

  if (result.errors.length > 0) {
    throw new Error(`CSV parse failed: ${result.errors[0].message}`);
  }

  return { text, rows: result.data };
}
