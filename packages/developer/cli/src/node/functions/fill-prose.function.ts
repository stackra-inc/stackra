/**
 * Stackra file contract:
 * Purpose: `fillProse(text, width?)`, one Markdown paragraph filled to `width` columns the way oxfmt writes it under
 *          the starter's `proseWrap: "always"`: the words joined by single spaces, each line taking as many words as
 *          fit, a line break only between words. An inline code span (`` `a b` ``) is one word, since the formatter
 *          never breaks inside it, and it joins the punctuation written against it (`` (`x`), ``). So the README.md
 *          and AGENTS.md that `stackra new` writes pass the app's `oxfmt --check .` whatever the description's
 *          length (STA-2869).
 * Boundary: pure; one paragraph of plain prose and inline code, no heading, list, table or fence. Widths count code
 *           points: a description in a wide script (CJK) can wrap where the formatter would not, and the app's
 *           `pnpm format` then puts it right.
 * Runtime: node
 * Governing contract: ADR 0007 (prose wraps at the code width); STA-2869.
 */
import { SCAFFOLD_PRINT_WIDTH } from "#node/constants/scaffold-print-width.constant";

/**
 * The words of a paragraph: runs of non-space text, where an inline code span (an opening run of backticks up to the
 * next run of the same length) never splits, even at a space inside it.
 */
function proseWords(text: string): string[] {
  const words: string[] = [];
  let word = "";
  let index = 0;
  while (index < text.length) {
    const char = text.charAt(index);
    if (char === "`") {
      // A code span opens with a run of backticks and closes at the next run of exactly that length.
      let run = 1;
      while (text.charAt(index + run) === "`") run += 1;
      // Walk the later backtick runs; a longer or shorter run is content of the span, not its end.
      let end = -1;
      for (let at = index + run; at < text.length && end === -1;) {
        if (text.charAt(at) !== "`") {
          at += 1;
          continue;
        }
        let length = 1;
        while (text.charAt(at + length) === "`") length += 1;
        if (length === run) end = at + length;
        at += length;
      }
      // No closing run: the backticks are plain text, and only they are taken here.
      if (end === -1) end = index + run;
      word += text.slice(index, end);
      index = end;
      continue;
    }
    if (/\s/u.test(char)) {
      if (word !== "") words.push(word);
      word = "";
    } else word += char;
    index += 1;
  }
  if (word !== "") words.push(word);
  return words;
}

/** The columns a word takes: its code points. */
const columns = (text: string): number => [...text].length;

/**
 * One paragraph filled to `width` columns, its lines joined by `\n` (no trailing newline).
 *
 * @param text - the paragraph; any run of spaces or line breaks in it is one space.
 * @param width - the column width; the starter's `printWidth` when absent.
 * @example
 * fillProse("one two three", 7); // "one two\nthree"
 * fillProse("see `a b c` here", 9); // "see\n`a b c`\nhere"
 */
export function fillProse(text: string, width: number = SCAFFOLD_PRINT_WIDTH): string {
  const lines: string[] = [];
  let line = "";
  for (const word of proseWords(text)) {
    // A word joins the line while the line, a space and the word fit; a word wider than `width` stands alone.
    if (line !== "" && columns(line) + 1 + columns(word) <= width) line += ` ${word}`;
    else {
      if (line !== "") lines.push(line);
      line = word;
    }
  }
  if (line !== "") lines.push(line);
  return lines.join("\n");
}
