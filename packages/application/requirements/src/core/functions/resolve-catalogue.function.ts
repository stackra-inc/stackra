/**
 * Stackra file contract:
 * Purpose: `resolveCatalogue(base, overlay, adjustments)`, the catalogue a scope works from: the base pack, the
 *          market overlay's patches merged over it, then the dashboard adjustments (switched-off and optional
 *          requirements), validated whole.
 * Boundary: pure. Throws `CatalogueInvalidError` for any fault: a bad shape, a missing English or Arabic text, a
 *           dependency on an unknown id, a dependency cycle. A disabled requirement disappears from the dependencies of
 *           the others, so switching one off never blocks the rest.
 * Runtime: isomorphic
 * Governing contract: STA-3735 ("market packs, dashboard-editable, not code").
 */
import type { RequirementCatalogue } from "#contracts/types/requirement-catalogue.type";
import type { RequirementDefinition } from "#contracts/types/requirement-definition.type";
import { CATALOGUE_OVERLAY_SCHEMA } from "#core/constants/catalogue-overlay-schema.constant";
import { REQUIREMENT_CATALOGUE_SCHEMA } from "#core/constants/requirement-catalogue-schema.constant";
import { CatalogueInvalidError } from "#core/errors/catalogue-invalid.error";
import type { CatalogueAdjustments } from "#core/types/catalogue-adjustments.type";

/** zod issues as `path: message` lines. */
const linesOf = (issues: readonly { path: PropertyKey[]; message: string }[]): string[] =>
  issues.map((issue) => `${issue.path.map(String).join(".")}: ${issue.message}`);

/** The first cycle found in the dependency graph, as a path of ids; null when there is none. */
function cycleIn(definitions: readonly RequirementDefinition[]): string[] | null {
  const byId = new Map(definitions.map((definition) => [definition.id, definition]));
  const done = new Set<string>();
  const onPath: string[] = [];
  const visit = (id: string): string[] | null => {
    if (done.has(id)) return null;
    const at = onPath.indexOf(id);
    if (at !== -1) return [...onPath.slice(at), id];
    onPath.push(id);
    for (const next of byId.get(id)?.dependsOn ?? []) {
      const found = visit(next);
      if (found !== null) return found;
    }
    onPath.pop();
    done.add(id);
    return null;
  };
  for (const definition of definitions) {
    const found = visit(definition.id);
    if (found !== null) return found;
  }
  return null;
}

/**
 * The validated catalogue, sorted by `order` then id.
 *
 * @example
 * const catalogue = resolveCatalogue(await source.base(), await source.overlay(market), { disabled: [], optional: [] });
 * @throws CatalogueInvalidError when the result is not a valid catalogue.
 */
export function resolveCatalogue(
  base: unknown,
  overlay: unknown,
  adjustments: CatalogueAdjustments,
): RequirementCatalogue {
  const parsedBase = REQUIREMENT_CATALOGUE_SCHEMA.safeParse(base);
  if (!parsedBase.success) {
    throw CatalogueInvalidError.create({ problems: linesOf(parsedBase.error.issues) });
  }
  let version = parsedBase.data.version;
  // Merge in a Map keyed by id, so a patch replaces fields of its entry and a new id appends one.
  const merged = new Map<string, Record<string, unknown>>(
    parsedBase.data.requirements.map((definition) => [definition.id, { ...definition }]),
  );
  if (overlay !== null && overlay !== undefined) {
    const parsedOverlay = CATALOGUE_OVERLAY_SCHEMA.safeParse(overlay);
    if (!parsedOverlay.success) {
      throw CatalogueInvalidError.create({
        problems: linesOf(parsedOverlay.error.issues).map((line) => `overlay.${line}`),
      });
    }
    version = `${version}+${parsedOverlay.data.market}.${parsedOverlay.data.version}`;
    for (const patch of parsedOverlay.data.patches) {
      const { removed, ...fields } = patch;
      if (removed === true) merged.delete(patch.id);
      else merged.set(patch.id, { ...merged.get(patch.id), ...fields });
    }
  }
  const disabled = new Set(adjustments.disabled);
  const optional = new Set(adjustments.optional);
  const kept = [...merged.values()]
    .filter((entry) => !disabled.has(String(entry["id"])))
    .map((entry) => ({
      ...entry,
      dependsOn: Array.isArray(entry["dependsOn"])
        ? entry["dependsOn"].filter((id) => !disabled.has(String(id)))
        : entry["dependsOn"],
      required: optional.has(String(entry["id"])) ? false : entry["required"],
    }));
  const parsed = REQUIREMENT_CATALOGUE_SCHEMA.safeParse({ version, requirements: kept });
  if (!parsed.success) {
    throw CatalogueInvalidError.create({ problems: linesOf(parsed.error.issues) });
  }
  const requirements = parsed.data.requirements as RequirementDefinition[];
  const ids = new Set(requirements.map((definition) => definition.id));
  const problems: string[] = [];
  for (const definition of requirements) {
    for (const dependency of definition.dependsOn) {
      if (!ids.has(dependency)) problems.push(`${definition.id}: depends on unknown ${dependency}`);
    }
    const check = definition.check;
    if (
      check.kind === "automatic" &&
      check.legalNameFrom !== null &&
      !ids.has(check.legalNameFrom)
    ) {
      problems.push(`${definition.id}: legalNameFrom names unknown ${check.legalNameFrom}`);
    }
  }
  const cycle = cycleIn(requirements);
  if (cycle !== null) problems.push(`dependency cycle: ${cycle.join(" -> ")}`);
  if (problems.length > 0) throw CatalogueInvalidError.create({ problems });
  return {
    version: parsed.data.version,
    requirements: requirements.toSorted((a, b) => a.order - b.order || a.id.localeCompare(b.id)),
  };
}
