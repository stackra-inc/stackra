/**
 * Stackra file contract:
 * Purpose: `checkWorkerDriverClosure(rows)`, the `worker-driver-closure` rule (ADR 0542 amendment of 2026-12-09,
 *          STA-3921): every driver gen's Workers wiring may load (a `.`, `./contracts` or `./worker` driver, or a
 *          `./node` or `./server` one that lists `worker` in `runtimes`) reaches, through its whole static import
 *          closure inside the workspace, no `node:` module outside `WORKER_NODE_BUILTINS` and no package of
 *          `WORKER_NODE_ONLY_PACKAGES`. Each finding names the port, the driver, the refused module and the import
 *          chain, so the fix lands where the import is, not in the driver.
 * Boundary: pure over the rows `workerDriverClosure` builds; a driver a Worker never loads gives nothing, however
 *           its closure looks. A loadable driver whose class file was not found is a finding too: the rule cannot
 *           vouch for it.
 * Runtime: node
 * Governing contract: ADR 0542 (decision 5; amendments of 2026-12-07 and 2026-12-09); `DriverOptions.runtimes`;
 *                     STA-3921.
 */
import type { WorkerDriverClosureRow } from "#node/types/worker-driver-closure-row.type";

/**
 * The findings of the closure report.
 *
 * @param rows - `workerDriverClosure`'s rows.
 * @example
 * checkWorkerDriverClosure(workerDriverClosure({ files, read, members })); // [] when every Workers driver is clean
 */
export function checkWorkerDriverClosure(rows: readonly WorkerDriverClosureRow[]): string[] {
  const findings: string[] = [];
  for (const row of rows) {
    if (!row.worker) continue;
    const named = `the ${row.port} driver \`${row.driver}\` (${row.class} from ${row.from})`;
    if (row.file === undefined) {
      findings.push(
        `${row.from}: ${named} may load in a Worker, but no source file declares ${row.class}, so its imports were not checked (ADR 0542)`,
      );
      continue;
    }
    const optOut =
      row.entry === "node" || row.entry === "server"
        ? `, or drop "worker" from its runtimes`
        : `, or move the driver to the package's ./node entry`;
    for (const { module, chain } of row.violations)
      findings.push(
        `${row.file}: ${named} may load in a Worker, but its imports reach ${module}: ${[...chain, module].join(" -> ")}; use a Web API or a module of WORKER_NODE_BUILTINS, reach the resource through a port${optOut} (ADR 0542 amendment of 2026-12-09)`,
      );
  }
  return findings;
}
