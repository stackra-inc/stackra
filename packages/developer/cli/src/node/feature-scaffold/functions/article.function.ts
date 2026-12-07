/**
 * Stackra file contract:
 * Purpose: `article(words)`, the indefinite article of the words a scaffolded doc or permission names: `an` before a
 *          vowel (`an audit entry`, `an order`), `a` otherwise (`a note`). The generated docs said "record a audit
 *          entry" before (STA-3474).
 * Boundary: pure. Reads the first letter only, so a silent or sounded letter (`an hour`, `a user`) is not told apart;
 *           the scaffold's words are model names, where the first letter holds.
 * Runtime: node
 * Governing contract: the file contract standard (AGENTS.md); ADR 0007 (doc comments read as sentences).
 */

/**
 * `an` before a word that starts with a vowel, else `a`.
 *
 * @param words - the words the article stands before (`audit entry`).
 * @example
 * `${article("audit entry")} audit entry`; // "an audit entry"
 */
export function article(words: string): "a" | "an" {
  return /^[aeiou]/i.test(words) ? "an" : "a";
}
