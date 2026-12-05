/**
 * Stackra file contract:
 * Purpose: `fillProse(text)`, one Markdown paragraph filled to 100 columns the way the repository's formatter fills
 *          prose (greedy, word by word), so a README a generator writes passes `oxfmt --check` whatever names and
 *          description it holds. An inline code span is one unit: the formatter never breaks inside it.
 * Boundary: pure; for plain paragraphs only (no lists, headings or fenced code).
 * Runtime: node
 * Governing contract: ADR 0007; STA-3294 question 7 (generated files pass the repository's checks).
 */

/** The formatter's line width for prose. */
const WIDTH = 100;

/** A word: an inline code span with what is glued to it (`a`, `b`,), or any other run of non-space. */
const WORD = /(?:[^\s`]*`[^`]*`)+[^\s`]*|\S+/g;

/**
 * Fills `text` into lines of at most 100 columns, a single word longer than that kept whole on its own line.
 *
 * @example
 * fillProse("Run `stackra gen` then the tests."); // ["Run `stackra gen` then the tests."]
 */
export function fillProse(text: string): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.match(WORD) ?? []) {
    if (line !== "" && line.length + 1 + word.length > WIDTH) {
      lines.push(line);
      line = word;
    } else line = line === "" ? word : `${line} ${word}`;
  }
  if (line !== "") lines.push(line);
  return lines;
}
