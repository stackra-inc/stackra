/**
 * Stackra file contract:
 * Purpose: `ComposeRecipeLayer`, what `composeRecipeLayerOf` answers (STA-3273): the recipe layer Runway lays under
 *          the root runway, and the root document without its recipe keys.
 * Boundary: type only; names only, never a secret value.
 * Runtime: isomorphic
 * Governing contract: plan A42 (layers); STA-3273.
 */

/** The recipe layer and the document it goes under. */
export type ComposeRecipeLayer = {
  /** `{ targets: { compose: { stacks: { <key>: <filled stack> } } } }`, or `{}` when no stack names a recipe. */
  readonly layer: Record<string, unknown>;
  /** The root document, each recipe stack without `recipe` and its recipe's block; the input itself when none. */
  readonly document: unknown;
};
