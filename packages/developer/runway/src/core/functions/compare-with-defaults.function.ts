/**
 * Stackra file contract:
 * Purpose: `compareWithDefaults(document)`, a root runway against `RUNWAY_DEFAULTS` (plan item A42, as the owner
 *          directed on 2026-12-04): which keys the file writes with exactly Runway's default (a created app writes
 *          them out on purpose, so they are listed, not refused), and which must-have and recommended keys still
 *          hold no value for an environment the app has (its region, its domain zone), so `stackra runway show
 *          --resolved --diff` tells a developer what is left before shipping.
 * Boundary: pure; reads the document and the table, changes nothing, refuses nothing (`runway validate` does that).
 *           A services destination the hosting preset gives is compared with the selected preset's value.
 * Runtime: isomorphic
 * Governing contract: ADR 0296; plan A42.
 */
import { HOSTING_PRESETS } from "#core/constants/hosting-presets.constant";
import { RUNWAY_DEFAULTS } from "#core/constants/runway-defaults.constant";
import { DeployKind } from "#core/enums/deploy-kind.enum";
import { resolveRootRunway } from "#core/functions/resolve-root-runway.function";
import type { DefaultsDiff } from "#core/types/defaults-diff.type";

/** The value at `path` inside `value`, or undefined. */
function at(value: unknown, path: readonly string[]): unknown {
  let here = value;
  for (const key of path) {
    if (typeof here !== "object" || here === null || Array.isArray(here)) return undefined;
    here = (here as Record<string, unknown>)[key];
  }
  return here;
}

/**
 * The file's keys that equal a default and the levelled keys still without a value.
 *
 * @param document - the root `runway.yaml` as YAML parses it.
 * @example
 * compareWithDefaults({ version: 3, project: "shop", environments: { dev: { lanes: { portStep: 100 } } } });
 * // { equal: [{ path: ["environments", "dev", "lanes", "portStep"], value: 100 }],
 * //   missing: [{ path: ["product", "key"], level: "recommended" }] }
 */
export function compareWithDefaults(document: unknown): DefaultsDiff {
  const resolved = resolveRootRunway(document);
  const environments = at(resolved.value, ["environments"]);
  const has = (name: string | undefined): boolean =>
    name !== undefined && at(environments, [name]) !== undefined;
  const equal: { path: readonly string[]; value: unknown }[] = [];
  const missing: DefaultsDiff["missing"][number][] = [];
  for (const row of RUNWAY_DEFAULTS) {
    const [first, environment] = row.path;
    // A row of an environment the app does not have says nothing about this file.
    if (first === "environments" && !has(environment)) continue;
    const written = at(document, row.path);
    const fallback =
      row.fromHosting === true
        ? HOSTING_PRESETS[resolved.hosting.preset][DeployKind.Services]
        : row.value;
    if (
      written !== undefined &&
      fallback !== undefined &&
      JSON.stringify(written) === JSON.stringify(fallback)
    )
      equal.push({ path: row.path, value: written });
    if (at(resolved.value, row.path) === undefined)
      missing.push({ path: row.path, level: row.level });
  }
  return { equal, missing };
}
