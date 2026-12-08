/**
 * Stackra file contract:
 * Purpose: `JsxAttribute`, one attribute of a JSX opening tag read as text: its name, where it starts, its value as
 *          written (quotes or braces included, empty for a bare attribute) and where the value starts.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3660.
 */

/** A JSX attribute. */
export type JsxAttribute = {
  /** The attribute name as written, such as `className`. */
  readonly name: string;
  /** The index in the source where the attribute name starts. */
  readonly at: number;
  /** The attribute value as written, quotes or braces included. */
  readonly value: string;
  /** The index in the source where the value starts. */
  readonly valueAt: number;
};
