/**
 * Stackra file contract:
 * Purpose: `resolveRootRunway(document)`, a root runway document with Runway's layers under it (plan item A42): the
 *          built-in defaults (`RUNWAY_DEFAULTS`), then the hosting preset the root selects with one line,
 *          `hosting: <preset>` (`compose` when it names none, owner ruling 2), which gives each deployed environment
 *          without a `destinations` block its services destination, then the file itself; per-environment
 *          overrides are the file's own `environments.<env>` blocks. A root that names no environment gets all four
 *          (dev, preview, staging, production), so a created app that writes the defaults out and one that writes
 *          `environments: {}` resolve the same; a root that names some has chosen them, and only those take
 *          defaults. No engine-cloud destination appears unless the file names one in `destinations`. A Compose
 *          stack that names a recipe (`recipe: zitadel`, STA-3273) gets the recipe's stack as a preset layer under
 *          the file's own stack keys (`composeRecipeLayerOf`).
 * Boundary: pure; a parsed YAML value in, the merged value, the preset and every value's source out. It checks
 *           nothing but a recipe stack's own inputs (`composeRecipeLayerOf` throws `RunwayInvalidError` when a recipe
 *           cannot fill its stack): the loaders pass `value` to `parseRunway`, which refuses a bad file, a bad
 *           `hosting` included.
 *           A value the file sets always wins, and an environment with its own `destinations` gets none from the
 *           preset, so today's full-form files keep every value they set. Most defaults added equal what Runway
 *           already assumed for an absent key; the dev `lanes.portStep` (100, was 0) and the reserved gateway ports
 *           (4000 and 9400) do not: see `RUNWAY_DEFAULTS` for the change and how to keep the old values. A root with
 *           no `environments` key gets no environment from the layers, so the schema still refuses it.
 * Runtime: isomorphic
 * Governing contract: ADR 0296; ADR 0352 (decision 1); plan A42 (layers 1 to 4; rulings 1 and 2 of 2026-12-04);
 *                     STA-3273 (Compose recipes).
 */
import { Enum } from "@stackra/contracts";

import { DEFAULT_HOSTING_PRESET } from "#core/constants/default-hosting-preset.constant";
import { HOSTING_PRESETS } from "#core/constants/hosting-presets.constant";
import { RUNWAY_DEFAULTS } from "#core/constants/runway-defaults.constant";
import { HostingPreset } from "#core/enums/hosting-preset.enum";
import { RunwayEnvironment } from "#core/enums/runway-environment.enum";
import { RunwayValueSource } from "#core/enums/runway-value-source.enum";
import { composeRecipeLayerOf } from "#core/functions/compose-recipe-layer-of.function";
import { mergeRunwayLayers } from "#core/functions/merge-runway-layers.function";
import type { ResolvedRunway } from "#core/types/resolved-runway.type";

/** The environments a deploy reaches; dev runs on the developer's machine and never takes a preset destination. */
const DEPLOYED: ReadonlySet<string> = new Set(
  Enum.values(RunwayEnvironment).filter((name) => name !== RunwayEnvironment.Dev),
);

/** A plain object as YAML parses a mapping. */
function isMapping(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** `value` set at `path` inside `into`, making the mappings on the way. */
function setAt(into: Record<string, unknown>, path: readonly string[], value: unknown): void {
  let at = into;
  for (const key of path.slice(0, -1)) {
    const next = at[key];
    at[key] = isMapping(next) ? next : {};
    at = at[key] as Record<string, unknown>;
  }
  const last = path.at(-1);
  if (last !== undefined) at[last] = value;
}

/** The table's values for the top keys and the environments in `scope`, as one document. */
function builtIn(scope: ReadonlySet<string>): Record<string, unknown> {
  const layer: Record<string, unknown> = {};
  for (const row of RUNWAY_DEFAULTS) {
    if (row.value === undefined || row.fromHosting === true) continue;
    const [first, environment] = row.path;
    if (first === "environments" && (environment === undefined || !scope.has(environment)))
      continue;
    setAt(layer, row.path, row.value);
  }
  return layer;
}

/**
 * The root runway `document` with the built-in defaults and its hosting preset applied.
 *
 * @param document - the root `runway.yaml` as YAML parses it (not yet checked).
 * @example
 * const { value, hosting } = resolveRootRunway({ version: 3, project: "shop", environments: {} });
 * hosting; // { preset: "compose", source: "built-in" }
 * value.environments.staging; // { destinations: { services: "compose" }, tier: "staging", deploy: { on: … } }
 * value.environments.dev.lanes.portStep; // 100
 */
export function resolveRootRunway(document: unknown): ResolvedRunway {
  const named = isMapping(document) ? document["hosting"] : undefined;
  // An unknown preset is left in the value for `parseRunway` to refuse; until then no preset applies.
  const known = Enum.values(HostingPreset).find((preset) => preset === named);
  const hosting =
    named === undefined
      ? { preset: DEFAULT_HOSTING_PRESET, source: RunwayValueSource.BuiltIn }
      : { preset: known ?? DEFAULT_HOSTING_PRESET, source: RunwayValueSource.Root };
  // Not a mapping: nothing to lay anything under; the schema check names the problem.
  if (!isMapping(document)) return { value: document, hosting, entries: [] };
  const environments = isMapping(document["environments"]) ? document["environments"] : {};
  const written = Object.keys(environments);
  // No `environments` key at all: no environment is made, so the schema still refuses the file (it is required).
  // No environment named: Runway's four. Some named: exactly those, so a full-form file gains no environment.
  const present = "environments" in document;
  const scope = new Set<string>(
    !present ? [] : written.length === 0 ? Enum.values(RunwayEnvironment) : written,
  );
  // Every environment in scope, in ADR 0170's order (an empty one too), so the result reads dev to production.
  const preset: Record<string, unknown> = {};
  for (const name of Enum.values(RunwayEnvironment).filter((key) => scope.has(key))) {
    const block = environments[name];
    // An environment that writes `destinations` has taken them over; dev never ships; a block that is not a
    // mapping is the schema's to refuse; an unknown preset gives nothing.
    const gets =
      (named === undefined || known !== undefined) &&
      DEPLOYED.has(name) &&
      (block === undefined || (isMapping(block) && block["destinations"] === undefined));
    preset[name] = gets ? { destinations: { ...HOSTING_PRESETS[hosting.preset] } } : {};
  }
  // A Compose stack that names a recipe gets the recipe's stack under the file's own keys (STA-3273).
  const recipes = composeRecipeLayerOf(document);
  const { value, entries } = mergeRunwayLayers([
    { value: builtIn(scope), source: RunwayValueSource.BuiltIn },
    { value: present ? { environments: preset } : {}, source: RunwayValueSource.Preset },
    { value: recipes.layer, source: RunwayValueSource.Preset },
    { value: recipes.document, source: RunwayValueSource.Root },
  ]);
  return { value, hosting, entries };
}
