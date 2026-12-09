/**
 * Stackra file contract:
 * Purpose: `AdrFrontmatter`, the machine-readable status an ADR page states in its frontmatter (STA-3943): `status`,
 *          `supersedes` and `supersededBy`, read by `adrFrontmatterOf`.
 * Boundary: type only; the description's leading status word stays the human-readable twin and must agree with it.
 * Runtime: node
 * Governing contract: ADR template (apps/docs/src/docs/adr/template.mdx); ADR 0547; STA-3943.
 */

/** The status fields of an ADR page's frontmatter. */
export type AdrFrontmatter = {
  /** The `status` value as written (`accepted`, `proposed`, `deferred`, `rejected`, `superseded`), or undefined. */
  readonly status: string | undefined;

  /** The ADR numbers this ADR replaces; empty when the key is absent. */
  readonly supersedes: readonly string[];

  /** The ADR numbers that replace this one; empty when the key is absent. */
  readonly supersededBy: readonly string[];

  /** What is wrong with the frontmatter itself (it does not parse, a list holds a non-string); empty when sound. */
  readonly problems: readonly string[];
};
