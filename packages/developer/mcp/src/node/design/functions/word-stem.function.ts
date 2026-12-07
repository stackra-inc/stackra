/**
 * Stackra file contract:
 * Purpose: `wordStem(word)`, a rough English stem for `design_search`: approve, approves, approved, approving and
 *          approval all become "approv"; loading and load become "load". At most two suffixes are cut, and a word is
 *          never cut below three letters.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: STA-3660.
 */

/** The suffixes cut, longest first within each family. */
const SUFFIXES = [
  "ations",
  "ation",
  "ments",
  "ment",
  "ings",
  "ing",
  "ions",
  "ion",
  "ials",
  "ial",
  "als",
  "al",
  "ers",
  "er",
  "ed",
  "es",
  "ly",
  "s",
  "e",
];

/**
 * The stem of a lower-case word.
 *
 * @param word - one word.
 * @example
 * wordStem("approvals"); // "approv"
 */
export function wordStem(word: string): string {
  let current = word;
  for (let round = 0; round < 2; round += 1) {
    // A copy per round, so the search below reads a binding the loop never changes.
    const stem = current;
    const suffix = SUFFIXES.find(
      (candidate) => stem.endsWith(candidate) && stem.length - candidate.length >= 3,
    );
    if (suffix === undefined) break;
    current = current.slice(0, -suffix.length);
  }
  return current;
}
