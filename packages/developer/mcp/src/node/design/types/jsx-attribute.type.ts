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
  readonly name: string;
  readonly at: number;
  readonly value: string;
  readonly valueAt: number;
};
