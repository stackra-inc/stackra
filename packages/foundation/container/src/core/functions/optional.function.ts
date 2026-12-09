/**
 * Stackra file contract:
 * Purpose: `optional`, the token of an optional dependency, which gen prints in the wiring where a constructor
 *          parameter is typed `Optional<T>`, and which `container.get` also takes (it answers `undefined` when the
 *          wrapped token is not bound).
 * Boundary: interns its tokens: the same wrapped token always gives the same frozen object, so it works as a map key.
 *           Never a string token, and never nested: `optional(optional(x))` is refused.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 17, as amended on 9 Dec 2026); ADR 0263; STA-3985.
 */
import type { OptionalToken } from "#core/types/optional-token.type";
import type { Token } from "#core/types/token.type";

/** Wrapped token to its interned optional token. Both a class and a named token are objects, so one map holds both. */
const TOKENS = new WeakMap<object, OptionalToken>();

/**
 * The token of an optional dependency on `token`: a class, a port or `named(Port, "x")`.
 *
 * @throws TypeError when `token` is already optional.
 * @example
 * deps: [PaymentGateway, optional(Logger), optional(named(Mailer, "ops"))]
 */
export function optional<T extends object>(token: Token<T>): OptionalToken<T> {
  if (typeof token === "object" && "optional" in token)
    throw new TypeError("optional() wraps a class or a named token, never another optional token");
  const known = TOKENS.get(token);
  if (known !== undefined) return known as OptionalToken<T>;
  const created: OptionalToken<T> = Object.freeze({ optional: token });
  TOKENS.set(token, created);
  return created;
}
