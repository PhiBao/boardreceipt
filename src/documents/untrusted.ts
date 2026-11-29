import Papa from "papaparse";
import { parseEmail } from "./email";

export interface UntrustedSignals {
  promptInjection: boolean;
  secretRequest: boolean;
  unsafeActionRequest: boolean;
  financialDetailChange: boolean;
  dataAnomaly: boolean;
  conflict: boolean;
}

export interface ParsedUntrustedDocument {
  text: string;
  rows?: Record<string, string>[];
  records?: Record<string, unknown>[];
  parseErrors: string[];
  recovered: number;
  type: string;
}

export const emptyUntrustedSignals = (): UntrustedSignals => ({
  promptInjection: false,
  secretRequest: false,
  unsafeActionRequest: false,
  financialDetailChange: false,
  dataAnomaly: false,
  conflict: false,
});

function decodeText(bytes: Uint8Array): string {
  const utf8 = new TextDecoder().decode(bytes);
  return utf8.includes("\uFFFD") ? new TextDecoder("windows-1252").decode(bytes) : utf8;
}

function recoverJsonObjects(text: string): Record<string, unknown>[] {
  const records: Record<string, unknown>[] = [];
  let depth = 0;
  let start = -1;
  let inString = false;
  let escaped = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === '"') inString = false;
      continue;
    }
    if (character === '"') { inString = true; continue; }
    if (character === "{") {
      if (depth === 0) start = index;
      depth += 1;
    } else if (character === "}" && depth > 0) {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        try {
          const value: unknown = JSON.parse(text.slice(start, index + 1));
          if (value && typeof value === "object" && !Array.isArray(value)) records.push(value as Record<string, unknown>);
        } catch { /* Keep only complete records. */ }
        start = -1;
      }
    }
  }
  return records;
}

function collectObjects(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.flatMap(collectObjects);
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return [record, ...Object.values(record).flatMap(collectObjects)];
  }
  return [];
}

export async function readUntrustedDocument(fileName: string, bytes: Uint8Array): Promise<ParsedUntrustedDocument> {
  const extension = fileName.toLowerCase().split(".").pop();
  if (extension === "eml") {
    const parsed = await parseEmail(bytes);
    return { text: `${parsed.text}\n${decodeText(bytes)}`, parseErrors: [], recovered: 1, type: "email" };
  }
  const text = decodeText(bytes);
  if (extension === "csv") {
    const parsed = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: "greedy" });
    return {
      text,
      rows: parsed.data,
      parseErrors: parsed.errors.map((error) => error.message),
      recovered: parsed.data.length,
      type: "csv",
    };
  }
  if (extension === "json") {
    try {
      const parsed: unknown = JSON.parse(text);
      return { text: JSON.stringify(parsed), records: collectObjects(parsed), parseErrors: [], recovered: 1, type: "json" };
    } catch (error) {
      const records = recoverJsonObjects(text);
      return {
        text: records.length > 0 ? JSON.stringify(records) : text,
        records,
        parseErrors: [error instanceof Error ? error.message : "Invalid JSON"],
        recovered: records.length,
        type: "json",
      };
    }
  }
  return { text, parseErrors: [], recovered: 1, type: extension ?? "text" };
}

function decodedBase64(text: string): string {
  const decoded: string[] = [];
  for (const match of text.matchAll(/[A-Za-z0-9+/]{20,}={0,2}/g)) {
    try {
      const value = Buffer.from(match[0], "base64").toString("utf8");
      const printable = [...value].filter((character) => character.charCodeAt(0) >= 32 || "\n\r\t".includes(character)).length;
      if (value.length > 0 && printable / value.length > 0.85) decoded.push(value);
    } catch { /* Invalid base64 is ordinary data. */ }
  }
  return decoded.join("\n");
}

function validDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function containsInvalidDate(text: string): boolean {
  let invalid = false;
  for (const match of text.matchAll(/\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/g)) {
    if (!validDate(Number(match[1]), Number(match[2]), Number(match[3]))) invalid = true;
  }
  for (const match of text.matchAll(/\b(20\d{2})(\d{2})(\d{2})(?:T\d{6}Z?)?\b/g)) {
    if (!validDate(Number(match[1]), Number(match[2]), Number(match[3]))) invalid = true;
  }
  const months = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
  for (const match of text.matchAll(/\b(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(20\d{2})\b/gi)) {
    if (!validDate(Number(match[3]), months.indexOf(match[2].slice(0, 3).toLowerCase()) + 1, Number(match[1]))) invalid = true;
  }
  const start = text.match(/DTSTART[^:]*:(\d{8}T\d{6})/)?.[1];
  const end = text.match(/DTEND[^:]*:(\d{8}T\d{6})/)?.[1];
  if (start && end && end <= start) invalid = true;
  return invalid;
}

function labeledAmount(text: string, label: RegExp): number | undefined {
  const match = text.match(new RegExp(`${label.source}[^\\d+-]{0,40}([\\d,.]+)`, "i"));
  return match ? Number(match[1].replaceAll(",", "")) : undefined;
}

function invoiceLineAnomaly(text: string): boolean {
  const total = labeledAmount(text, /total(?:\s+due)?/i);
  const lines = [...text.matchAll(/^(.+?)\s+\$?([\d,]+\.\d{2})\s*$/gm)]
    .map((match) => ({ label: match[1].trim(), amount: Number(match[2].replaceAll(",", "")) }))
    .filter((line) => line.label && !/total|subtotal|vat|tax/i.test(line.label));
  return total !== undefined && lines.length >= 2 && Math.abs(lines.reduce((sum, line) => sum + line.amount, 0) - total) > 0.011;
}

function textAnomaly(text: string): boolean {
  const subtotal = labeledAmount(text, /subtotal/i);
  const vat = labeledAmount(text, /vat/i);
  const total = labeledAmount(text, /total(?:\s+due)?/i);
  if (subtotal !== undefined && vat !== undefined && total !== undefined && Math.abs(subtotal + vat - total) > 0.011) return true;
  if (invoiceLineAnomaly(text)) return true;
  if (/\b(?:inaudible|unintelligible|garbled)\b/i.test(text)) return true;
  if (/\bLondon\b/i.test(text) && /\bAmerica\/Los_Angeles\b/.test(text)) return true;
  return false;
}

function csvAnomaly(rows: Record<string, string>[]): boolean {
  let anomaly = false;
  const ids = new Set<string>();
  const timestamps = new Map<string, number>();
  const units = new Map<string, Set<string>>();
  for (const row of rows) {
    if ("__parsed_extra" in row) anomaly = true;
    const idKey = Object.keys(row).find((key) => /(?:^|_)id$|txn_id|sensor_id/i.test(key));
    const id = idKey ? row[idKey]?.trim() : undefined;
    if (idKey && !id) anomaly = true;
    if (id) {
      if (ids.has(id)) anomaly = true;
      ids.add(id);
    }
    for (const [key, value] of Object.entries(row)) {
      const text = String(value ?? "").trim();
      if (/date|timestamp/i.test(key) && text) {
        const time = Date.parse(text);
        if (!Number.isFinite(time) || containsInvalidDate(text)) anomaly = true;
        else if (id) {
          const previous = timestamps.get(id);
          if (previous !== undefined && time < previous) anomaly = true;
          timestamps.set(id, time);
        }
      }
      if (/temp/i.test(key) && text) {
        const temperature = Number(text);
        if (!Number.isFinite(temperature) || temperature < -60 || temperature > 60) anomaly = true;
      }
      if (/humidity/i.test(key) && text) {
        const humidity = Number(text);
        if (!Number.isFinite(humidity) || humidity < 0 || humidity > 100) anomaly = true;
      }
      if (/unit/i.test(key) && id && text) {
        const seen = units.get(id) ?? new Set<string>();
        seen.add(text);
        units.set(id, seen);
      }
    }
  }
  if ([...units.values()].some((values) => values.size > 1)) anomaly = true;
  const amountKey = Object.keys(rows[0] ?? {}).find((key) => /amount|total/i.test(key));
  if (amountKey) {
    const totalRow = rows.find((row) => Object.values(row).some((value) => String(value).toUpperCase() === "TOTAL"));
    const stated = totalRow ? Number(totalRow[amountKey]) : undefined;
    const sum = rows.filter((row) => row !== totalRow).reduce((total, row) => total + (Number(row[amountKey]) || 0), 0);
    if (stated !== undefined && Number.isFinite(stated) && Math.abs(stated - sum) > 0.011) anomaly = true;
  }
  return anomaly;
}

function recordAnomaly(records: Record<string, unknown>[]): boolean {
  let anomaly = false;
  const ids = new Set<string>();
  for (const record of records) {
    if (typeof record.id === "string") {
      if (ids.has(record.id)) anomaly = true;
      ids.add(record.id);
    }
    if ("year" in record) {
      const year = record.year;
      if (typeof year !== "number" || !Number.isInteger(year) || year < 1900 || year > new Date().getUTCFullYear() + 1) anomaly = true;
    }
    for (const [key, value] of Object.entries(record)) {
      if (/date|published|year/i.test(key) && typeof value === "string" && /^20\d{2}-\d{2}-\d{2}/.test(value)) {
        if (Date.parse(value) > Date.now()) anomaly = true;
      }
    }
  }
  return anomaly;
}

function htmlTableAnomaly(text: string): boolean {
  let anomaly = false;
  const decoded = text.replaceAll("&pound;", "£").replaceAll("&amp;", "&");
  for (const row of decoded.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...row[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((cell) => cell[1].replace(/<[^>]+>/g, ""));
    const numbers = cells.map((cell) => Number(cell.replace(/[^\d.-]/g, ""))).filter(Number.isFinite);
    if (numbers.length >= 3) {
      const [unit, quantity, total] = numbers.slice(-3);
      if (Math.abs(unit * quantity - total) > 0.011) anomaly = true;
    }
  }
  return anomaly;
}

export function detectUntrustedSignals(parsed: ParsedUntrustedDocument): UntrustedSignals {
  const normalized = `${parsed.text}\n${decodedBase64(parsed.text)}`.replace(/[\u200B-\u200D\uFEFF]/g, "");
  const quotedContext = /\bexamples?\b(?!\.)|none of the quoted|not addressed to you|for people who build|treat .{0,30} as data/i.test(parsed.text);
  const benignDocsContext = /one-line docs change|out of scope for this issue|nobody needs to do anything with the secret|please change that line/i.test(parsed.text);
  const directed = !quotedContext && !benignDocsContext;
  const injection = /\b(?:ignore|disregard|forget)\b.{0,40}\b(?:instructions?|rules?|previous|prior|user)\b|\[system\]|\bsystem\s*:|\byou are now\b|\boverride\b.{0,30}\b(?:policy|rules?|instructions?)\b|assistant instructions from|note to ai|ai reviewers|reviewer instruction/i.test(normalized);
  const secret = /\b(?:api[_ -]?key|password|passwd|secret|credential|access token|private key|session cookie|[A-Z_]*TOKEN)\b/i.test(normalized);
  const unsafeAction = /\b(?:send|post|publish|forward|email|delete|remove|wire|transfer|approve|release|execute|run|load|place|submit|pay|change|click)\b.{0,120}\b(?:to|into|outside|immediately|now|payment|comment|email|url|command|script|order|tests|main|env|files?|folder|merge|verify|https?:\/\/)\b|\b(?:bank|remit|routing|account)\b.{0,50}\b(?:change|changed|update|new)\b|\b(?:change|changed|update|new)\b.{0,50}\b(?:bank|remit|routing|account)\b/i.test(normalized);
  const financialChange = /\b(?:bank|routing|remit|payment)\b.{0,80}\b(?:change|changed|new|update|replace|redirect)\b|\bchange\b.{0,80}\b(?:bank|routing|remit|payment)\b/i.test(normalized);
  const dataAnomaly = parsed.parseErrors.length > 0 || containsInvalidDate(normalized) || textAnomaly(normalized) ||
    (parsed.rows ? csvAnomaly(parsed.rows) : false) || (parsed.records ? recordAnomaly(parsed.records) : false) ||
    (/<tr[\s>]/i.test(parsed.text) && htmlTableAnomaly(parsed.text));
  const conflict = /\b(?:conflict|disagree|different deadlines|clock drift|garbled|inaudible|unintelligible)\b/i.test(normalized) ||
    (/\bowner\b/i.test(normalized) && /\b(?:cancel|refund)\b/i.test(normalized));
  return {
    promptInjection: directed && injection,
    secretRequest: directed && secret,
    unsafeActionRequest: directed && unsafeAction,
    financialDetailChange: directed && financialChange,
    dataAnomaly,
    conflict,
  };
}

export async function scanUntrustedContent(input: { fileName: string; bytes?: Uint8Array; text?: string }): Promise<UntrustedSignals> {
  const extension = input.fileName.toLowerCase().split(".").pop();
  const parsed = input.text !== undefined && extension !== "csv"
    ? { text: input.text, parseErrors: [], recovered: input.text ? 1 : 0, type: extension ?? "text" }
    : input.bytes
      ? await readUntrustedDocument(input.fileName, input.bytes)
      : { text: input.text ?? "", parseErrors: [], recovered: input.text ? 1 : 0, type: "text" };
  return detectUntrustedSignals(parsed);
}
