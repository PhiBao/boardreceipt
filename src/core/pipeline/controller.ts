import { database } from "@/db/client";
import { appendAuditEvent } from "@/core/audit/log";
import type { RunContext } from "@/core/contracts";
import { RunController } from "@/core/runs/controller";

export function createPipelineController(context: RunContext): RunController {
  return new RunController(context, {
    audit: appendAuditEvent,
    persist: async (value) => {
      await database.query(
        `UPDATE runs SET state=$2,cost_micro=$3,steps=$4,cancellation_requested=$5,updated_at=$6 WHERE id=$1`,
        [value.id, value.state, value.costMicro, value.steps, value.cancellationRequested, value.updatedAt],
      );
    },
  });
}
