/**
 * Stackra file contract:
 * Purpose: `DriverOptions`, the optional second argument of `Driver(Port, options)`: `internal` keeps a driver out of
 *          every candidate list, `testDefault` makes it the driver its own package's tests take for its port, and
 *          `runtimes` names the server runtimes a driver of a `./node` or `./server` entry also runs on (ADR 0542: the
 *          Workers target).
 * Boundary: a type only. Gen reads the options from the source; the container only records them with the kind.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 16 and 25); ADR 0266 (2026-10-28 note: internal and test-default drivers);
 *                     ADR 0542 (decision 5: which entries a Workers target loads; amendment of 2026-12-09: the import
 *                     closure check).
 */

/** How gen treats a driver beyond implementing its port. */
export interface DriverOptions {
  /**
   * A helper the package uses itself and does not export (a dev fallback, a worker-only proxy): never a candidate in
   * a manifest or a wiring, so no host can select it.
   */
  readonly internal?: boolean;
  /**
   * The driver the package's own tests take when nothing selects one and it ships no `memory` or single `./testing`
   * driver. Hosts are unaffected; they select through config as before.
   */
  readonly testDefault?: boolean;
  /**
   * The server runtimes this driver runs on, when that differs from its entry's default. A driver in a `./node` or
   * `./server` entry runs on `node` only unless it lists `worker` here too: gen's Workers wiring keeps such a candidate
   * only when it does (ADR 0542 decision 5 and its amendment of 2026-12-07). A driver that lists `worker` imports no
   * Node-only module (no `node:fs`, no native addon, no TCP client workerd cannot run) and reaches Postgres only
   * through the `Database` port, which the Workers target binds to the `hyperdrive` driver; `pnpm validate` holds its
   * whole import closure to the `nodejs_compat` allow-list (rule `worker-driver-closure`, ADR 0542 amendment of
   * 2026-12-09). Drivers in `.` run everywhere and drivers in `./worker` run on `worker` only, so neither sets it.
   * Absent, nothing changes: every existing driver keeps its entry's default.
   */
  readonly runtimes?: readonly ("node" | "worker")[];
}
