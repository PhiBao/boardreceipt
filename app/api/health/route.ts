import { checkDatabase } from "@/db/client";

export const dynamic = "force-dynamic";

export async function GET() {
  const databaseReady = await checkDatabase().catch(() => false);
  return Response.json(
    { status: databaseReady ? "ok" : "unavailable", database: databaseReady ? "ready" : "unavailable" },
    { status: databaseReady ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
