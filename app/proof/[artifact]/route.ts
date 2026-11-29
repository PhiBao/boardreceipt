import { readFile } from "node:fs/promises";
import path from "node:path";

const files: Record<string, { name: string; contentType: string }> = {
  "decision-receipt": { name: "decision-receipt.md", contentType: "text/markdown; charset=utf-8" },
  "statute-snapshot": { name: "statute-snapshot.md", contentType: "text/markdown; charset=utf-8" },
  "sandbox-state-diff": { name: "sandbox-state-diff.json", contentType: "application/json; charset=utf-8" },
  "audit-verification": { name: "audit-verification.txt", contentType: "text/plain; charset=utf-8" },
  "kill-switch": { name: "kill-switch.txt", contentType: "text/plain; charset=utf-8" },
  "sponsor-receipts": { name: "sponsor-receipts.md", contentType: "text/markdown; charset=utf-8" },
  manifest: { name: "manifest.json", contentType: "application/json; charset=utf-8" },
};

export async function GET(_request: Request, { params }: { params: Promise<{ artifact: string }> }) {
  const { artifact } = await params;
  const selected = files[artifact];
  if (!selected) return new Response("Not found", { status: 404 });
  const body = await readFile(path.join(process.cwd(), "proof", selected.name));
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": selected.contentType,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
