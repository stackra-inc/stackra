/**
 * Stackra file contract:
 * Purpose: `unifiedDiff(before, after)`, a file's change as diff lines: every non-empty line before as `- line`, then
 *          every non-empty line after as `+ line`.
 * Boundary: pure; the web and native `AnswerDiff` both call it. It is a whole-file before and after, not a line diff:
 *           the answer block carries both texts and the code block draws the signs.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 21: the `answer.diff` block).
 */

/** Each non-empty line of `text`, prefixed with `sign`. */
const signed = (text: string, sign: string): string[] =>
  text
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => `${sign} ${line}`);

/**
 * The diff text of one file.
 *
 * @param before - the file's text before.
 * @param after - the file's text after.
 * @returns the lines, joined by newlines.
 * @example
 * unifiedDiff("a\n", "b\n"); // "- a\n+ b"
 */
export function unifiedDiff(before: string, after: string): string {
  return [...signed(before, "-"), ...signed(after, "+")].join("\n");
}
