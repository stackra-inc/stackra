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
  /** The prop name as written in the API doc. */
  readonly name: string;
  /** The prop's TypeScript type, as written in the API doc. */
  readonly type: string;
  /** True when the prop must be passed. */
  readonly required: boolean;
  /** The default value as written, or null when there is none. */
  readonly default: string | null;
  /** Whether it is a plain prop (`prop`) or an event handler (`event`). */
  readonly kind: string;
  /** Which library declares the prop, such as `stackra`, `react-aria` or `heroui`. */
  readonly source: string;
  /** What the prop does, when the API doc says. */
  readonly description?: string;
};
