/**
 * Stackra file contract:
 * Purpose: `EncoreWireTypes`, what `encoreWireTypes` answers: each reached schema's declared name, the declarations
 *          and the references it could not resolve.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0237 (STA-2934 note).
 */

/** The wire types of a typed Encore endpoints file. */
export interface EncoreWireTypes {
  /** The declared name of each schema key reached (`shop.CancelOrderInput` is `CancelOrderInput`). */
  readonly names: ReadonlyMap<string, string>;

  /** The declarations, sorted by name, each without a trailing newline. */
  readonly declarations: readonly string[];

  /** The schema keys referenced but absent from the schemas given, sorted. */
  readonly missing: readonly string[];
}
