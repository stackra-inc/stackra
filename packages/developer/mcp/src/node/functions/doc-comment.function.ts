/**
 * Stackra file contract:
 * Purpose: `docComment(text, indent)`, the TSDoc block of one generated declaration: `/** text *\/` on one line when it
 *          fits in 100 columns (the formatter's width), else a block whose lines are wrapped to that width.
 * Boundary: pure; the caller passes text that holds no `*`.
 * Runtime: node
 * Governing contract: ADR 0007 (every declaration carries a TSDoc purpose sentence); STA-3294 question 7.
 */
import { wrapText } from "#node/functions/wrap-text.function";

/** The formatter's line width. */
const WIDTH = 100;

/**
 * The comment lines, each starting with `indent`.
 *
 * @param text - the purpose sentence.
 * @param indent - the declaration's indentation (`""` or two spaces).
 * @example
 * docComment("The title.", "  "); // ["  /** The title. *\/"]
 */
export function docComment(text: string, indent: string): string[] {
  const single = `${indent}/** ${text.trim()} */`;
  if (single.length <= WIDTH) return [single];
  return [`${indent}/**`, ...wrapText(text, `${indent} * `, `${indent} * `, WIDTH), `${indent} */`];
}
