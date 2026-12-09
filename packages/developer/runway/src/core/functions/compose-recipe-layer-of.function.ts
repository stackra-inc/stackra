/**
 * Stackra file contract:
 * Purpose: `composeRecipeLayerOf(document)`, the Compose recipes of a root runway as one of Runway's layers
 *          (STA-3273). A stack of `targets.compose.stacks` that says `recipe: <name>` is filled by that recipe from
 *          its `<name>` block: `recipe: zitadel` with `zitadel: { domain, database }` becomes ZITADEL on a Figentra
 *          Data database (`zitadelStackOf`). The answer is the recipe layer (the filled stacks, laid under the
 *          file) and the document without the recipe keys, so the runway's own stack keys still win and the
 *          stack that reaches `COMPOSE_STACK_SETTINGS_SCHEMA` is a plain one.
 * Boundary: pure; a parsed YAML value in, fresh values out (the document is never changed). A runway with no recipe
 *           stack gets an empty layer and its own document back. A recipe stack the recipe cannot fill throws
 *           `RunwayInvalidError` naming every problem at its path, since nothing later could report it better.
 * Runtime: isomorphic
 * Governing contract: ADR 0296 (runway validation names the path); plan A42 (layers); owner direction of 2026-12-04
 *                     ("configuration, not code"); STA-3273.
 */
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { zitadelStackOf } from "#core/functions/zitadel-stack-of.function";
import type { ComposeRecipeLayer } from "#core/types/compose-recipe-layer.type";
import type { RunwayIssue } from "#core/types/runway-issue.type";

/** Each recipe, by the name a stack's `recipe` gives; its inputs are the stack's block of the same name. */
const RECIPES = Object.freeze({ zitadel: zitadelStackOf });

/** A plain object as YAML parses a mapping. */
function isMapping(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * The recipe layer of `document` and the document without its recipe keys.
 *
 * @param document - the root `runway.yaml` as YAML parses it (not yet checked).
 * @param source - the file named in an error.
 * @throws RunwayInvalidError naming every recipe stack problem.
 * @example
 * const { layer, document: own } = composeRecipeLayerOf(root);
 * layer.targets.compose.stacks.identity.services.zitadel.image; // "ghcr.io/zitadel/zitadel:v4.20.5@sha256:…"
 */
export function composeRecipeLayerOf(
  document: unknown,
  source = "runway.yaml",
): ComposeRecipeLayer {
  if (!isMapping(document)) return { layer: {}, document };
  const targets = document["targets"];
  if (!isMapping(targets)) return { layer: {}, document };
  const compose = targets["compose"];
  if (!isMapping(compose)) return { layer: {}, document };
  const stacks = compose["stacks"];
  if (!isMapping(stacks)) return { layer: {}, document };

  const layered: Record<string, unknown> = {};
  const own: Record<string, unknown> = {};
  const issues: RunwayIssue[] = [];
  for (const [key, stack] of Object.entries(stacks)) {
    if (!isMapping(stack) || stack["recipe"] === undefined) {
      own[key] = stack;
      continue;
    }
    const name = stack["recipe"];
    // Own keys only, so a name such as `toString` is an unknown recipe, not the prototype's function.
    const recipe =
      typeof name === "string" && Object.hasOwn(RECIPES, name)
        ? RECIPES[name as keyof typeof RECIPES]
        : undefined;
    if (recipe === undefined) {
      issues.push({
        path: `targets.compose.stacks.${key}.recipe`,
        message: `Unknown recipe ${String(name)} (known: ${Object.keys(RECIPES).join(", ")})`,
      });
      continue;
    }
    const filled = recipe(key, stack, document["resources"]);
    if (filled.stack === undefined) {
      issues.push(...filled.issues);
      continue;
    }
    layered[key] = filled.stack;
    // The recipe keys are the recipe's input, not the stack's: the stack schema never sees them.
    own[key] = Object.fromEntries(
      Object.entries(stack).filter(([field]) => field !== "recipe" && field !== name),
    );
  }
  if (issues.length > 0) throw new RunwayInvalidError(source, issues);
  if (Object.keys(layered).length === 0) return { layer: {}, document };
  return {
    layer: { targets: { compose: { stacks: layered } } },
    document: {
      ...document,
      targets: { ...targets, compose: { ...compose, stacks: own } },
    },
  };
}
