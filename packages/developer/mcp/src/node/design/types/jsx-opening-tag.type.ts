/**
 * Stackra file contract:
 * Purpose: `JsxOpeningTag`, one JSX opening tag read as text: its name, where it starts and ends, whether it closes
 *          itself, and its attributes.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3660.
 */
import type { JsxAttribute } from "#node/design/types/jsx-attribute.type";

/** A JSX opening tag. */
export type JsxOpeningTag = {
  /** The tag name as written, such as `Card.Header`. */
  readonly name: string;
  /** The index in the source of the tag's `<`. */
  readonly at: number;
  /** The index after the `>` that ends the opening tag. */
  readonly end: number;
  /** The tag ends in `/>`: it has no children and no closing tag. */
  readonly isSelfClosing: boolean;
  /** The tag's attributes, in source order. */
  readonly attributes: readonly JsxAttribute[];
};
