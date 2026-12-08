/**
 * Stackra file contract:
 * Purpose: `sameLegalName(listed, legal)`, whether a store listing's seller or copyright line names the member's legal
 *          entity: compared without case, punctuation, a copyright sign or a year, and with runs of spaces folded.
 * Boundary: pure. A copyright line passes when it contains the legal name (`© 2026 Acme Trading Ltd` names
 *           `Acme Trading Ltd`); a seller must equal it after folding.
 * Runtime: isomorphic
 * Governing contract: ADR 0545 (decision 6: "the listing names the member as seller and copyright holder").
 */

/** Lower case, letters and digits of any script only, single spaces. */
const fold = (text: string): string =>
  text
    .normalize("NFKC")
    .toLowerCase()
    .replaceAll(/[©®™]/gu, " ")
    .replaceAll(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/**
 * `mode` picks equality (seller) or containment (copyright line, which carries a year).
 *
 * @example
 * sameLegalName("ACME Trading, Ltd.", "Acme Trading Ltd", "equal"); // true
 * sameLegalName("© 2026 Acme Trading Ltd", "Acme Trading Ltd", "contains"); // true
 */
export function sameLegalName(listed: string, legal: string, mode: "equal" | "contains"): boolean {
  const a = fold(listed);
  const b = fold(legal);
  if (b.length === 0) return false;
  return mode === "equal" ? a === b : ` ${a} `.includes(` ${b} `);
}
