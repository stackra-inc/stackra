/**
 * Stackra file contract:
 * Purpose: `OfferedToolsOptions`, what `OfferedToolDispatcherDriver` narrows the host's tools to: the action keys the
 *          effective configuration allows (`tools.allow`).
 * Boundary: an abstract class of declared fields, so the driver's constructor parameter is a class token gen accepts
 *           (`token_not_a_class` otherwise); a plain `{ allow }` object fits it structurally.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28: offered-only tools); ADR 0294 (constructor tokens are classes).
 */

/** The tools the assistant may offer. */
export abstract class OfferedToolsOptions {
  /** The allowed action keys, with or without their `@<version>`; tools are listed, never `*`. */
  declare readonly allow: readonly string[];
}
