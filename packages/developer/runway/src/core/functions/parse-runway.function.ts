/**
 * Stackra file contract:
 * Purpose: `parseRunway(kind, document, source?)`, the one check of a runway document against its format version 3
 *          schema: the root runway, or an app or service member runway. It accepts and refuses what the canonical
 *          `tools/schemas/runway-<kind>.schema.json` does, plus the cross-field rules JSON Schema cannot state (`min`
 *          not above `max`; a var reference names exactly one origin; two surfaces never resolve to one host in an
 *          environment, `host_collision`, STA-1796). Returns the document typed for its kind. A root that still
 *          holds `providers.encore` is refused with one specific issue (`ENGINE_BLOCK_REMOVED`, code
 *          `runway_engine_block_removed`): the block is removed in 0.34.0, empty or filled, with no grace release.
 * Boundary: a parsed value in, a parsed value out; reading and YAML parsing are `readRunway`'s (`./node`). Topology
 *           placement needs the member list and is `checkPlacement`'s.
 * Runtime: isomorphic
 * Governing contract: ADR 0296 (decisions 1, 2 and 5, its 2026-10-24 note, and enforcement).
 */
import { ENGINE_BLOCK_REMOVED } from "#core/constants/engine-block-removed.constant";
import { RUNWAY_SCHEMAS } from "#core/constants/runway-schemas.constant";
import type { RunwayKind } from "#core/enums/runway-kind.enum";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { checkHosts } from "#core/functions/check-hosts.function";
import { issuesOf } from "#core/functions/issues-of.function";
import type { RootRunway } from "#core/types/root-runway.type";
import type { RunwayDocument } from "#core/types/runway-document.type";

/**
 * The parsed runway of `kind`.
 *
 * @param kind - which runway the document is.
 * @param document - the parsed YAML (or JSON) value.
 * @param source - the file path or a description, for the error; defaults to `<kind> runway`.
 * @throws RunwayInvalidError naming every invalid path: an unknown or root-only key in a member runway, a dedicated
 *         resource without a reason, an engine ADR 0296 does not list, a grouped topology without groups, a version
 *         other than 3, and so on.
 * @example
 * const commerce = parseRunway("service", parse(text), "services/commerce/runway.yaml");
 * commerce.requires?.cache?.engine; // "valkey"
 */
export function parseRunway<K extends RunwayKind>(
  kind: K,
  document: unknown,
  source = `${kind} runway`,
): RunwayDocument[K] {
  const result = RUNWAY_SCHEMAS[kind].safeParse(document);
  // The removed engine block is named on its own, before any other issue, rather than as an unknown key.
  const removed = kind === "root" && holdsEngineBlock(document) ? [ENGINE_BLOCK_REMOVED] : [];
  if (!result.success || removed.length > 0)
    throw new RunwayInvalidError(source, [
      ...removed.map(({ path, message }) => ({ path, message })),
      // Whatever the schema says inside the removed block is moot: the one fix is to delete it.
      ...(result.success ? [] : issuesOf(result.error)).filter(
        ({ path }) =>
          removed.length === 0 ||
          (path !== ENGINE_BLOCK_REMOVED.path && !path.startsWith(`${ENGINE_BLOCK_REMOVED.path}.`)),
      ),
    ]);
  // Two surfaces on one host would share the edge's one KV row for it (STA-1796).
  if (kind === "root") {
    const collisions = checkHosts(result.data as RootRunway);
    if (collisions.length > 0)
      throw new RunwayInvalidError(
        source,
        collisions.map(({ path, message }) => ({ path, message })),
      );
  }
  return result.data as RunwayDocument[K];
}

/** Whether a root document still holds `providers.encore`, in any form (an empty block too). */
function holdsEngineBlock(document: unknown): boolean {
  const providers =
    typeof document === "object" && document !== null
      ? (document as Record<string, unknown>)["providers"]
      : undefined;
  return typeof providers === "object" && providers !== null && "encore" in providers;
}
