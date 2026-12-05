/**
 * Stackra file contract:
 * Purpose: `EngineDatabaseDeps`, the machine inputs `engineDatabaseUrl` reads (the daemon port's holder, the engine
 *          process, the live dev session check, the run that answers); a test replaces each, so no engine or daemon
 *          is touched.
 * Boundary: types only; the function in `engine-database-url.function.ts` takes them.
 * Runtime: node
 * Governing contract: ADR 0305 (rules 10 and 12: declarations in their own file); STA-3299.
 */
import type { EngineAnswer } from "#node/engine/types/engine-answer.type";
import type { ToolRun } from "#node/types/tool-run.type";

/** The machine's inputs, each defaulting to the real one. */
export type EngineDatabaseDeps = {
  /** The program holding the engine daemon's port (`engineDaemonHolder`). */
  readonly holder?: () => string | undefined;
  /** The engine process for the arguments (`engineRun`); throws when the engine is not delivered. */
  readonly engine?: (args: readonly string[], cwd: string) => ToolRun;
  /** Whether a `stackra dev` session is running the member's app (`engineAppRunning`). */
  readonly session?: (cwd: string) => boolean;
  /** Runs the engine process and answers its status and output (`spawnSync`, no shell, 15 s limit). */
  readonly run?: (tool: ToolRun) => EngineAnswer;
};
