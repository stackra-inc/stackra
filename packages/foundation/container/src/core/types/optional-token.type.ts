/**
 * Stackra file contract:
 * Purpose: `OptionalToken<T>`, the value `optional(token)` returns: the wiring's way to ask for a dependency the
 *          host may leave unbound, where a constructor parameter is typed `Optional<T>`.
 * Boundary: a type only, and never a `Token`: it wraps one. The container resolves it to the wrapped token's instance
 *           when it binds that token, else to `undefined`, and never throws `UnresolvedPortError` or
 *           `UnboundTokenError` for it. One value exists per wrapped token (`optional` interns it).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 17, as amended on 9 Dec 2026); ADR 0263; STA-3985.
 */
import type { Token } from "#core/types/token.type";

/** The token of an optional dependency. */
export interface OptionalToken<T extends object = object> {
  /** The token resolved when the container binds it: a class, a port or `named(Port, "x")`. */
  readonly optional: Token<T>;
}
