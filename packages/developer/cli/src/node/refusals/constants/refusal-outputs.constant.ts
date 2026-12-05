/**
 * Stackra file contract:
 * Purpose: `REFUSAL_OUTPUTS`, where `stackra refusals` writes gen's published refusal catalogue in this repository:
 *          the JSON shipped inside `@stackra/gen` (`refusals.json`, exported as `@stackra/gen/refusals.json`) and the
 *          generated docs page, both repository-relative, and the command a person runs to regenerate them.
 * Boundary: data only. The paths are the framework repository's own layout; `refusalCatalogueFindings` checks them
 *           only where the gen package lives, so a product repository is never asked for them.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3: the repository scripts are CLI commands); STA-3294 question 8.
 */

/** The generated files of the refusal catalogue and the command that writes them. */
export const REFUSAL_OUTPUTS = {
  /** The gen package folder; its presence marks the framework repository. */
  gen: "packages/developer/gen",
  /** The published JSON, inside the gen package. */
  json: "packages/developer/gen/refusals.json",
  /** The generated docs page, served at `/build/refusals`. */
  page: "apps/docs/src/docs/build/refusals.mdx",
  /** How a person regenerates both. */
  command: "stackra refusals",
} as const;
