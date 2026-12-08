/**
 * Stackra file contract:
 * Purpose: `matchLevel(query, word)`, how well a query word matches a word for `design_search`: 1 identical, 0.9 the
 *          same stem, 0.6 a shared prefix of five letters (both at least five long), else 0.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: STA-3660.
 */
import { wordStem } from "#node/design/functions/word-stem.function";

/**
 * The match level of two lower-case words.
 *
 * @param query - a word of the query.
 * @param word - a word of a component's name, title, keywords or description.
 * @example
 * matchLevel("approve", "approval"); // 0.9
 */
export function matchLevel(query: string, word: string): number {
  if (query === word) return 1;
  if (wordStem(query) === wordStem(word)) return 0.9;
  if (query.length >= 5 && word.length >= 5 && query.slice(0, 5) === word.slice(0, 5)) return 0.6;
  return 0;
}
