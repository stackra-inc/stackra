/**
 * Stackra file contract:
 * Purpose: `workersRuntimeDependencies()`, the runtime dependencies `stackra create --target workers` gives each
 *          service so the Workers entry gen writes resolves on the first run (STA-3765): for every Durable Object class
 *          gen exports (`WORKER_DURABLE_OBJECT_CLASSES`) whose driver the Workers preset selects
 *          (`WORKERS_SERVICE_CONFIG`: `locking.driver` and `cache.driver` `durable_object`), the package of its module
 *          (`@stackra/locking/worker` → `@stackra/locking`), as `catalog:stackra`. The golden path found the gap: a
 *          fresh Workers app's entry re-exported `LockObject` from `@stackra/locking/worker`, a package the starter's
 *          service reaches only through another package, so its type-check stopped with TS2307.
 * Boundary: pure: reads two published tables, returns names and catalog specifiers only. A new Durable Object driver
 *           in gen's table, once the preset selects it, is picked up here with no change (configuration, not code).
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 4, 5 and 9); ADR 0515 (`create`); versions policy (catalogs); STA-3765.
 */
import { WORKER_DURABLE_OBJECT_CLASSES } from "@stackra/gen";
import { WORKERS_SERVICE_CONFIG } from "@stackra/runway";

/** The catalog every `@stackra/*` dependency of a starter names. */
const STACKRA_CATALOG = "catalog:stackra";

/**
 * The value at a dotted config path of the Workers preset (`locking.driver` → `"durable_object"`), or undefined. The
 * preset's keys may themselves hold a dot (`app.edge`), so the longest key the path starts with wins.
 *
 * @param path - a config path such as `locking.driver`.
 * @returns the preset's value there, or undefined when the preset sets none.
 */
function presetValueAt(path: string): unknown {
  const key = Object.keys(WORKERS_SERVICE_CONFIG)
    .filter((name) => path.startsWith(`${name}.`))
    .toSorted((a, b) => b.length - a.length)[0];
  if (key === undefined) return undefined;
  let value: unknown = WORKERS_SERVICE_CONFIG[key];
  for (const part of path.slice(key.length + 1).split(".")) {
    if (typeof value !== "object" || value === null) return undefined;
    value = (value as Readonly<Record<string, unknown>>)[part];
  }
  return value;
}

/**
 * The package each Durable Object class the Workers preset selects comes from, to `catalog:stackra`, sorted by name.
 *
 * @returns e.g. `{ "@stackra/cache": "catalog:stackra", "@stackra/locking": "catalog:stackra" }`.
 * @example
 * const runtime = workersRuntimeDependencies();
 * // { "@stackra/cache": "catalog:stackra", "@stackra/locking": "catalog:stackra" }
 */
export function workersRuntimeDependencies(): Readonly<Record<string, string>> {
  const names = WORKER_DURABLE_OBJECT_CLASSES.filter(
    (row) => presetValueAt(row.selectedBy) === row.driver,
  ).map((row) => row.from.replace(/\/worker$/, ""));
  return Object.fromEntries(
    [...new Set(names)].toSorted().map((name): [string, string] => [name, STACKRA_CATALOG]),
  );
}
