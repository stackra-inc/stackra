/**
 * Stackra file contract:
 * Purpose: `squashName(text)`, a name in lower case with spaces, dashes and underscores removed, so "Button Group",
 *          "button-group" and "ButtonGroup" compare equal in every design tool.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: STA-3660.
 */

/**
 * The comparable form of a name.
 *
 * @param text - a name as typed.
 * @example
 * squashName("Button Group"); // "buttongroup"
 */
export function squashName(text: string): string {
  return text.toLowerCase().replaceAll(/[\s_-]+/g, "");
}
