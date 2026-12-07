/**
 * Stackra file contract:
 * Purpose: `RunTables`, the four run repositories a run's erasure removes rows from, children first.
 * Boundary: a type only; the Postgres stores pass their own repositories.
 * Runtime: node
 * Governing contract: ADR 0100 (decision 9); ADR 0294 (as amended by programming model v3.1, AGENTS.md)
 */
import type { Repository } from "@stackra/database";

import type { RunApproval } from "#node/models/run-approval.model";
import type { RunStep } from "#node/models/run-step.model";
import type { Run } from "#node/models/run.model";
import type { ToolCall } from "#node/models/tool-call.model";

/** The run repositories, by table. */
export interface RunTables {
  /** The repository of `ai.runs`, the runs themselves, removed last. */
  readonly runs: Repository<Run>;

  /** The repository of `ai.run_steps`, each run's steps. */
  readonly steps: Repository<RunStep>;

  /** The repository of `ai.tool_calls`, the tool calls a run's steps made. */
  readonly calls: Repository<ToolCall>;

  /** The repository of `ai.run_approvals`, the approval decisions a run waited on. */
  readonly decisions: Repository<RunApproval>;
}
