import type { RunContext } from "@/core/contracts";
import { RunController } from "./controller";

export function createRunController(
  context: RunContext,
  options: ConstructorParameters<typeof RunController>[1] = {},
): RunController {
  return new RunController(context, options);
}

export { RunCancelledError, RunLimitError } from "./controller";
