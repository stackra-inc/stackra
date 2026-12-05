/**
 * Stackra file contract:
 * Purpose: `EngineAppRunningDeps`, the machine inputs `engineAppRunning` reads: the dev facts, the process listening on
 *          a port, and a process's parent. A test replaces each, so no file, port or process of the machine is read.
 * Boundary: types only; the function in `engine-app-running.function.ts` takes them.
 * Runtime: node
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3299 (review M1).
 */
import type { DevFactsSlice } from "#node/types/dev-facts-slice.type";

/** The machine's inputs, each defaulting to the real one. */
export type EngineAppRunningDeps = {
  /** The dev facts around a member (`devFactsOf`). */
  readonly facts?: (cwd: string) => DevFactsSlice | undefined;
  /** The process listening on a local port (`listeningPid`). */
  readonly listener?: (port: number) => string | undefined;
  /** A process's parent (`parentPid`). */
  readonly parent?: (pid: string) => string | undefined;
};
