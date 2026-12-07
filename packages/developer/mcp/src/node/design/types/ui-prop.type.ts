/**
 * Stackra file contract:
 * Purpose: `UiProp`, one prop of a component (or of one of its parts) in the components contract: its type, whether it
 *          is required, its default, its kind and where it is declared, with the API doc's description when it has one.
 * Boundary: type only; the shape `components.json` of the `stackra-ui` skill writes.
 * Runtime: node
 * Governing contract: STA-3660.
 */

/** A prop in the components contract. */
export type UiProp = {
  /** The part it belongs to (the component itself, or a part such as `Card.Header`). */
  readonly part: string;
  readonly name: string;
  readonly type: string;
  readonly required: boolean;
  readonly default: string | null;
  readonly kind: string;
  readonly source: string;
  readonly description?: string;
};
