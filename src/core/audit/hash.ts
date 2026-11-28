import { createHash } from "node:crypto";
import type { AuditEvent } from "@/core/contracts";

export function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }

  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(record)
        .sort()
        .filter((key) => record[key] !== undefined)
        .map((key) => [key, canonicalize(record[key])]),
    );
  }

  return value;
}

export function computeAuditHash(event: Omit<AuditEvent, "hash">, previousHash?: string): string {
  const payload = JSON.stringify({
    previousHash: previousHash ?? null,
    event: canonicalize(event),
  });
  return createHash("sha256").update(payload).digest("hex");
}
