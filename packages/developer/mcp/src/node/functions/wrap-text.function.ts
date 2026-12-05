/**
 * Stackra file contract:
 * Purpose: `wrapText(text, first, rest, width)`, a sentence broken into lines no wider than `width` at word boundaries,
 *          the first line after `first` and every other line after `rest`: how the generators lay out the contract
 *          header and doc comments of the files they write, the way the repository's own files are laid out.
 * Boundary: pure. A single word longer than the room is kept whole on its own line; nothing is ever cut.
 * Runtime: node
 * Governing contract: ADR 0007 (the contract header and doc comments); STA-3294 question 7.
 */

/**
 * The wrapped lines.
 *
 * @param text - the text; runs of white space count as one space.
 * @param first - what opens the first line (` * Purpose: `).
 * @param rest - what opens every other line (` *          `).
 * @param width - the widest a line may be.
 * @example
 * wrapText("a b c", " * ", " * ", 6); // [" * a b", " * c"]
 */
export function wrapText(text: string, first: string, rest: string, width: number): string[] {
  const lines: string[] = [];
  let line = first;
  let empty = true;
  for (const word of text.trim().split(/\s+/)) {
    if (!empty && line.length + 1 + word.length > width) {
      lines.push(line);
      line = rest + word;
    } else line = empty ? line + word : `${line} ${word}`;
    empty = false;
  }
  lines.push(line);
  return lines;
}
