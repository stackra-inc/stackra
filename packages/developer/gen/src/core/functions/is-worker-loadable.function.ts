/**
 * Stackra file contract:
 * Purpose: `isWorkerLoadable`, whether a Workers entry may load a driver candidate: a candidate from `.`, `/contracts`
 *          or `/worker` always; one from `/node` or `/server` only when its manifest class lists `worker` in
 *          `runtimes` (`DriverOptions.runtimes`); one from a client entry (`/react`, `/native`, `/desktop`,
 *          `/browser`) never. `/server` opts in like `/node` (ADR 0542 decision 5, amended 2026-12-07): the Workers
 *          service already runs @stackra/app's server pipeline (`serveGuardedCall`, the guards), so a web-standard
 *          server driver such as the `oidc` `JsonWebKeys` one may declare it, and without it a service on Workers would
 *          have no key source for its bearer check.
 * Boundary: pure. The entry is read from the specifier: the subpath after the package name of an `@scope/pkg/...`
 *           specifier, or the first segment of a member's own `#entry/...` import (`#core`, `#contracts`, `#config`,
 *           `#modules`, `#src` and the generated `#stackra` count as `.`). Any other entry (`/testing`, an unknown
 *           one) is refused: a Worker loads only what is known to run there. The engine wiring keeps `isLoadable`; this rule applies to the Workers
 *           wiring only, so the engine output does not change (ADR 0542 decision 5).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 5 and its amendment of 2026-12-07); ADR 0294 (decision 26: the driver
 *                     registry).
 */

/** The entries a Worker always loads: the package root, its contracts and its Workers entry. */
const ALWAYS: ReadonlySet<string> = new Set([".", "contracts", "worker"]);

/** A member's own import roots that are its core code (its `.` entry), never a runtime-target entry. */
const OWN_CORE: ReadonlySet<string> = new Set([
  "core",
  "contracts",
  "config",
  "modules",
  "src",
  "stackra",
]);

/** The entry `from` names: `.` for a package root or a member's core code, else the entry's first segment. */
function entryOf(from: string): string {
  if (from.startsWith("#")) {
    const root = from.slice(1).split("/")[0] ?? "";
    return OWN_CORE.has(root) ? "." : root;
  }
  // `@scope/pkg/entry/...` or `pkg/entry/...`: the segment after the package name
  const parts = from.split("/");
  const entry = from.startsWith("@") ? parts[2] : parts[1];
  return entry === undefined || entry === "" ? "." : entry;
}

/**
 * Whether a candidate from `from` whose manifest class lists `runtimes` may load in a Worker.
 *
 * @param from - the candidate's specifier (`@stackra/queue/node`, `#core/drivers/memory-x.driver`).
 * @param runtimes - the manifest class's `runtimes` (`DriverOptions.runtimes`), when the driver declares them.
 * @example
 * isWorkerLoadable("@stackra/queue/worker", undefined); // true
 * isWorkerLoadable("@stackra/queue/node", ["node", "worker"]); // true
 * isWorkerLoadable("@stackra/cache/node", undefined); // false
 * isWorkerLoadable("@stackra/app/server", ["node", "worker"]); // true
 */
export function isWorkerLoadable(from: string, runtimes: readonly string[] | undefined): boolean {
  const entry = entryOf(from);
  if (ALWAYS.has(entry)) return true;
  // A server-runtime entry loads only a driver that declares it runs on workerd too.
  if (entry === "node" || entry === "server") return runtimes?.includes("worker") === true;
  return false;
}
