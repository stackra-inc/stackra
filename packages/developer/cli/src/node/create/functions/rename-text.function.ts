/**
 * Stackra file contract:
 * Purpose: `renameText(body, renames)`, a starter file's text with its placeholder names replaced in ONE pass: at
 *          each position the first rule of the ordered list whose `from` matches there wins, and the text a rule
 *          writes is never read again by a later rule. So a project name that contains a placeholder (`acme2-shop`
 *          in a starter whose placeholder is `acme`) comes out as itself, not as `acme2shop2-shop` (lesson L23,
 *          plan item A14).
 * Boundary: pure; returns the new text.
 * Runtime: node
 * Governing contract: ADR 0515 (decision 5: the rename list of `stackra.starter.yaml`); STA-1952 spec FR-006.
 */

/** One rename rule, its `to` already filled with the app's names. */
type Rename = { readonly from: string; readonly to: string };

/** `value` with every regular-expression special character escaped, so it matches itself literally. */
const literal = (value: string): string => value.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The text with every rule applied at once.
 *
 * @param body - the file's text.
 * @param renames - the ordered rules, most specific first (the manifest's order); an empty `from` is skipped.
 * @example
 * renameText("acme-platform, key acme", [{ from: "acme-platform", to: "acme2-shop" }, { from: "acme", to: "acme2shop" }]);
 * // "acme2-shop, key acme2shop" (a sequential replace would give "acme2shop2-shop, key acme2shop")
 */
export function renameText(body: string, renames: readonly Rename[]): string {
  const rules = renames.filter(({ from }) => from !== "");
  if (rules.length === 0) return body;
  // Alternation tries the alternatives in list order at each position, so the manifest's "most specific first"
  // order keeps its meaning; the first rule listed for a `from` wins, as it did when the rules ran one by one.
  const to = new Map<string, string>();
  for (const { from, to: value } of rules) if (!to.has(from)) to.set(from, value);
  const pattern = new RegExp([...to.keys()].map(literal).join("|"), "g");
  return body.replaceAll(pattern, (match) => to.get(match) ?? match);
}
