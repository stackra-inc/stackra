/**
 * Stackra file contract:
 * Purpose: `fillProse(text, width?)`, one Markdown paragraph filled to `width` columns the way oxfmt (its bundled
 *          Prettier Markdown printer) writes it under the starter's `proseWrap: "always"`: the words joined by single
 *          spaces, each line taking as many words as fit, a line break only between words. An inline code span
 *          (`` `a b` ``) is one word, since the formatter never breaks inside it, and it joins the punctuation
 *          written against it (`` (`x`), ``). A word that would turn the line it starts into a list item, a heading
 *          or a quote (`-`, `+`, `*`, `#` to `######`, `1.`, `2)`, anything starting with `>`) never starts a line:
 *          the formatter keeps it on the line of the word before it, so the two move together. Widths count as the
 *          formatter counts them (wide and fullwidth characters and emoji take two columns, control characters,
 *          combining diacritics and variation selectors none). So the README.md and AGENTS.md that `stackra new`
 *          writes pass the app's `oxfmt --check .` whatever the description (STA-2869).
 * Boundary: pure; one paragraph of plain prose, inline code and emphasis without spaces inside it (`**Tier:**`); no
 *           heading, list, table or fence. Words split at spaces, tabs and line breaks only, as the formatter splits
 *           them. A run of CJK text with no space in it stays one word here, while the formatter may break inside
 *           it: such a description can still need one `pnpm format`.
 * Runtime: node
 * Governing contract: ADR 0007 (prose wraps at the code width); STA-2869.
 */
import { SCAFFOLD_PRINT_WIDTH } from "#node/constants/scaffold-print-width.constant";

/** The whitespace the formatter splits Markdown words at: space, tab and line break. */
const SPACE = /[\t\n ]/u;

/** A word that never starts a line: it would make the line a quote, a list item or a heading (Prettier's rule). */
const NEVER_FIRST = /^>|^(?:[*+-]|#{1,6}|\d+[).])$/u;

/**
 * The words of a paragraph: runs of non-space text, where an inline code span (an opening run of backticks up to the
 * next run of the same length) never splits, even at a space inside it; a line break inside a span reads as a space,
 * as CommonMark reads it. A backslash-escaped backtick opens no span.
 */
function proseWords(text: string): string[] {
  const words: string[] = [];
  let word = "";
  let index = 0;
  while (index < text.length) {
    const char = text.charAt(index);
    if (char === "\\" && index + 1 < text.length && !SPACE.test(text.charAt(index + 1))) {
      // An escape and the character it escapes are plain text: `\`` opens no code span.
      word += text.slice(index, index + 2);
      index += 2;
      continue;
    }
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
      word += text.slice(index, end).replaceAll("\n", " ");
      index = end;
      continue;
    }
    if (SPACE.test(char)) {
      if (word !== "") words.push(word);
      word = "";
    } else word += char;
    index += 1;
  }
  if (word !== "") words.push(word);
  return words;
}

/**
 * The code points that take two columns: the East Asian wide and fullwidth blocks (Hangul Jamo, CJK punctuation and
 * ideographs, kana, Hangul syllables, compatibility ideographs, fullwidth forms) and the supplementary ideographic
 * planes. Emoji are counted apart (`EMOJI`).
 */
const WIDE: readonly (readonly [number, number])[] = [
  [0x11_00, 0x11_5f],
  [0x23_29, 0x23_2a],
  [0x2e_80, 0x30_3e],
  [0x30_41, 0x33_ff],
  [0x34_00, 0x4d_bf],
  [0x4e_00, 0x9f_ff],
  [0xa0_00, 0xa4_cf],
  [0xa9_60, 0xa9_7f],
  [0xac_00, 0xd7_a3],
  [0xf9_00, 0xfa_ff],
  [0xfe_10, 0xfe_19],
  [0xfe_30, 0xfe_6f],
  [0xff_00, 0xff_60],
  [0xff_e0, 0xff_e6],
  [0x2_00_00, 0x2_ff_fd],
  [0x3_00_00, 0x3_ff_fd],
];

/** An emoji drawn as a picture by default (two columns); a text-style symbol such as `©` takes one. */
const EMOJI = /\p{Emoji_Presentation}/u;

/**
 * The columns a word takes, as the formatter's string width counts them: ASCII one each; control characters, the
 * combining diacritics (U+0300 to U+036F) and the variation selectors (U+FE00 to U+FE0F) none; a wide or fullwidth
 * character or an emoji two; anything else one.
 */
function columns(text: string): number {
  if (/^[\x20-\x7e]*$/u.test(text)) return text.length;
  let width = 0;
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) continue;
    if ((code >= 0x3_00 && code <= 0x3_6f) || (code >= 0xfe_00 && code <= 0xfe_0f)) continue;
    const wide = EMOJI.test(char) || WIDE.some(([low, high]) => code >= low && code <= high);
    width += wide ? 2 : 1;
  }
  return width;
}

/**
 * The units a line breaks between: the words, with each word that must not start a line (`NEVER_FIRST`) joined by a
 * space to the unit before it, so it moves to a new line only together with that word.
 */
function breakUnits(words: readonly string[]): string[] {
  const units: string[] = [];
  for (const word of words) {
    const last = units.length - 1;
    if (last >= 0 && NEVER_FIRST.test(word)) units[last] = `${units[last]} ${word}`;
    else units.push(word);
  }
  return units;
}

/**
 * One paragraph filled to `width` columns, its lines joined by `\n` (no trailing newline).
 *
 * @param text - the paragraph; any run of spaces, tabs or line breaks in it is one space.
 * @param width - the column width; the starter's `printWidth` when absent.
 * @example
 * fillProse("one two three", 7); // "one two\nthree"
 * fillProse("see `a b c` here", 9); // "see\n`a b c`\nhere"
 * fillProse("rules for a - and more", 12); // "rules for\na - and more"
 */
export function fillProse(text: string, width: number = SCAFFOLD_PRINT_WIDTH): string {
  const lines: string[] = [];
  let line = "";
  for (const unit of breakUnits(proseWords(text))) {
    // A unit joins the line while the line, a space and the unit fit; a unit wider than `width` stands alone.
    if (line !== "" && columns(line) + 1 + columns(unit) <= width) line += ` ${unit}`;
    else {
      if (line !== "") lines.push(line);
      line = unit;
    }
  }
  if (line !== "") lines.push(line);
  return lines.join("\n");
}
