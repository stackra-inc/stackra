/**
 * Stackra file contract:
 * Purpose: `visibleStopWord(word, name)`, the text a PromptInput's Stop button shows when `isStopWordVisible` is on:
 *          the catalogue's short word while the button's accessible name holds it, else the name itself, so the
 *          visible text is always part of the name and voice control finds the button by what it shows.
 * Boundary: pure; compares in lower case, which leaves scripts with no case (Arabic) as they are.
 * Runtime: isomorphic
 * Governing contract: WCAG 2.2 SC 2.5.3 (label in name); STA-3212.
 */

/**
 * The Stop button's visible text.
 * @param word - the short word from the catalogue, such as "Stop"
 * @param name - the button's accessible name: the caller's `stopLabel`, or the catalogue's "Stop generating"
 * @returns `word` when `name` holds it, else `name`
 * @example
 * visibleStopWord("Stop", "Cancel reply"); // "Cancel reply"
 */
export function visibleStopWord(word: string, name: string): string {
  return name.toLowerCase().includes(word.toLowerCase()) ? word : name;
}
