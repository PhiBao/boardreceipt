import { exportRunTrace } from "@/core/trace/export";
import { workspaceContext } from "@/workspace/context";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const context = await workspaceContext();
  const trace = await exportRunTrace({ associationId: context.associationId, runId: id });
  return Response.json(trace, {
    headers: {
      "Cache-Control": "no-store",
      "Content-Disposition": `attachment; filename="boardreceipt-${encodeURIComponent(id)}-trace.json"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
