/**
 * Stackra file contract:
 * Purpose: `TASK_COMMANDS`, the front-door task commands `stackra` adds for the tasks no other command answers
 *          (`install`, `format`, `format:check`, `spell`, `lint:root`, `test:int`, `test:coverage`, `test:e2e`,
 *          `secrets-scan`, `clean`), one console command class per `TASKS` entry marked `wrapper`, in `TASKS` order.
 * Boundary: data only; built once at import. `build`, `typecheck`, `lint` and `test` are the member tool commands
 *           (`toolCommand`), which run their `TASKS` entry at the workspace root, so they are not repeated here.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 (rule 1: `stackra` wraps tasks, not tools).
 */
import type { CommandClass } from "@stackra/console";

import { TASKS } from "#node/front-door/constants/tasks.constant";
import { taskCommand } from "#node/front-door/functions/task-command.function";

/** One command class per front-door task. */
export const TASK_COMMANDS: readonly CommandClass[] = TASKS.filter(
  (task) => task.answeredBy === "wrapper",
).map((task) => taskCommand(task));
