/**
 * Stackra file contract:
 * Purpose: `typedNameMatches`, whether what a person typed names the thing they are about to destroy, the gate of the
 *          type-the-name confirmation. It forgives what does not change the name: letter case, spaces at the ends and
 *          runs of spaces inside, Unicode form, and marks (accents, Arabic short vowels, the tatweel). An empty name
 *          never matches, so a missing name can never unlock the action.
 * Boundary: pure. Both sides are compared in the same form, so the reader's locale cannot make one side differ.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: the same rule on web and native); STA-3049 (confirm by cost, owner
 *          approval 2026-12-08); WCAG 2.2 SC 3.3.4.
 */

/** Combining marks (accents, Arabic short vowels and shadda) and the Arabic tatweel, which do not change a name. */
const MARKS = /[\p{M}ـ]/gu;

/** Runs of white space, made one space. */
const SPACES = /\s+/gu;

/** The form both sides are compared in. */
const comparable = (text: string): string =>
  text
    .normalize("NFKD")
    .replace(MARKS, "")
    .normalize("NFC")
    .trim()
    .replace(SPACES, " ")
    .toLowerCase();

/**
 * Whether `typed` names `name`.
 *
 * @param typed - what the person typed
 * @param name - the name of the thing, or the count of a selection
 * @returns true when both name the same thing; never for an empty name
 * @example
 * typedNameMatches("  acme   CORP ", "Acme Corp"); // true
 * typedNameMatches("Acme", "Acme Corp"); // false
 * typedNameMatches("", ""); // false
 */
export function typedNameMatches(typed: string, name: string): boolean {
  const expected = comparable(name);
  return expected !== "" && comparable(typed) === expected;
}
