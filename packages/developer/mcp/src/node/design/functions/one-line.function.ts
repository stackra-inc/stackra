/**
 * Stackra file contract:
 * Purpose: `oneLine(text, max?)`, the first sentence of a description with whitespace collapsed, cut at `max`
 *          characters: the short description a component list carries.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: STA-3660.
 */

/**
 * The first line of a description.
 *
 * @param text - the description.
 * @param max - the longest result, 110 characters by default.
 * @example
 * oneLine("Shows a value. Second sentence."); // "Shows a value."
 */
export function oneLine(text: string, max = 110): string {
  const flat = text.replaceAll(/\s+/g, " ").trim();
  const sentence = flat.indexOf(". ");
  const line = sentence !== -1 && sentence < max ? flat.slice(0, sentence + 1) : flat;
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}
