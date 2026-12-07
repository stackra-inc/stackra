/**
 * Stackra file contract:
 * Purpose: `wordsOf(text)`, the lower-case words of a text for `design_search`: split on anything that is not a letter
 *          or digit, and on camel-case humps (ApprovalCard: approval, card).
 * Boundary: pure.
 * Runtime: node
 * Governing contract: STA-3660.
 */

/**
 * The words of a text.
 *
 * @param text - a name, title, description or query.
 * @example
 * wordsOf("ApprovalCard isLoading"); // ["approval", "card", "is", "loading"]
 */
export function wordsOf(text: string): string[] {
  return text
    .replaceAll(/([a-z\d])([A-Z])/g, "$1 $2")
    .replaceAll(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length > 0);
}
