/**
 * Stackra file contract:
 * Purpose: `WorkerDriverClosureRow`, one row of the Workers driver closure report (STA-3921): a driver class a
 *          package's committed manifest lists, the runtimes it runs on, whether gen's Workers wiring may load it, and
 *          whether its static import closure inside the workspace stays within `WORKER_NODE_BUILTINS` and clear of
 *          `WORKER_NODE_ONLY_PACKAGES`. The Workers coverage work (STA-3922) reads these rows.
 * Boundary: type only; `workerDriverClosure` fills it. Every driver of every manifest is a row, so the report also
 *           shows which node-only drivers could declare `worker`; only a worker-loadable row with violations is a
 *           finding.
 * Runtime: node
 * Governing contract: ADR 0542 (decision 5; amendment of 2026-12-09); `DriverOptions.runtimes`; STA-3921.
 */
import type { WorkerClosureViolation } from "#node/types/worker-closure-violation.type";

/** One driver of the closure report. */
export type WorkerDriverClosureRow = {
  /** The port class name (`ContextStorage`). */
  readonly port: string;

  /** The port's manifest key (`actions.ContextStorage`). */
  readonly key: string;

  /** The driver's candidate name (`async`). */
  readonly driver: string;

  /** The driver class name (`AsyncContextStorageDriver`). */
  readonly class: string;

  /** The specifier the manifest imports the class from (`@stackra/actions/node`). */
  readonly from: string;

  /** The entry that specifier names: `.`, `contracts`, `worker`, `node`, `server` or another. */
  readonly entry: string;

  /** The class's source file, repository-relative, or `undefined` when it was not found. */
  readonly file: string | undefined;

  /**
   * The server runtimes it runs on: the manifest's `runtimes` when the driver declares them, else its entry's
   * default (`.` and `contracts` both, `worker` Workers only, any other entry `node`).
   */
  readonly runtimes: readonly string[];

  /** Whether the driver declares `runtimes` itself (`Driver(Port, { runtimes })`). */
  readonly declared: boolean;

  /** Whether gen's Workers wiring may load it (gen's `isWorkerLoadable`). */
  readonly worker: boolean;

  /** Whether its closure reaches no refused module (a row whose file was not found is not clean). */
  readonly clean: boolean;

  /** Each refused module the closure reaches, with its shortest chain. */
  readonly violations: readonly WorkerClosureViolation[];
};
