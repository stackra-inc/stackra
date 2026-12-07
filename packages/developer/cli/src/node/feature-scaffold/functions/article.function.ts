/**
 * Stackra file contract:
 * Purpose: `article(words)`, the indefinite article of the words a scaffolded doc or permission names: `an` before a
 *          vowel sound (`an audit entry`, `an order`, `an update`, `an hour`), `a` otherwise (`a note`, `a user`,
 *          `a unit`, `a euro price`). The generated docs said "record a audit entry" before (STA-3474).
 * Boundary: pure. Reads the spelling, not the sound, so it uses the two common English exceptions to the first
 *           letter: a `u` read as "you" (`user`, `unit`, `usage`: a `u`, one consonant, then a vowel, or `uni`) and
 *           `eu` or `one` take `a`; a silent `h` (`hour`, `honest`, `honour`, `heir`) takes `an`. A rarer word
 *           (`an Uber`) may still read wrong; the scaffold's words are model and verb names, where these rules hold.
 * Runtime: node
 * Governing contract: the file contract standard (AGENTS.md); ADR 0007 (doc comments read as sentences).
 */

/**
 * The spellings that start with a vowel letter but a consonant sound: a `u` read as "you" (`user`, `unit`, `usage`,
 * `utility`, `uniform`, never `update` or `under`, where a second consonant follows), `eu` (`euro`) and `one`.
 */
const CONSONANT_SOUND = /^(?:u[b-df-hj-np-tv-z][aeiou]|uni|eu|one\b)/i;

/** The spellings that start with a consonant letter but a vowel sound: a silent `h`. */
const SILENT_H = /^(?:hour|honest|honou?r|heir)/i;

/**
 * `an` before a word that starts with a vowel sound, else `a`.
 *
 * @param words - the words the article stands before (`audit entry`).
 * @example
 * `${article("audit entry")} audit entry`; // "an audit entry"
 * `${article("user")} user`; // "a user"
 */
export function article(words: string): "a" | "an" {
  if (SILENT_H.test(words)) return "an";
  if (CONSONANT_SOUND.test(words)) return "a";
  return /^[aeiou]/i.test(words) ? "an" : "a";
}
