/**
 * Stackra file contract:
 * Purpose: `@Unclassified("reason")`, the explicit opt-out of the gen rule `field_unclassified`: a field whose name
 *          looks personal or secret (`tokenHash`, `email`, `wrapped`) but that holds no personal data and no usable
 *          secret records why, in one sentence, instead of carrying a `@Classified` class.
 * Boundary: made with `createDecorator`, so `Unclassified.members(Model)` gives each opted-out field's reason. It records
 *           only and never changes behaviour: the field is still logged, exported and erased as an unclassified field.
 *           An empty or blank reason throws a TypeError on import, so an opt-out always says why. It may mark the
 *           shape kinds only, and gen reads the reason as a string literal.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (amendment 2026-12-09, STA-3957: classification coverage is enforced by gen);
 *                     ADR 0134 (classification); ADR 0294 (decision 6: field decorators).
 */
import { createDecorator, DecoratorTarget } from "@stackra/container";
import type { AnyClass, DecoratorFunction } from "@stackra/container";

import { SHAPE_KINDS } from "#core/constants/shape-kinds.constant";

/** The recording decorator; `Unclassified(reason)` checks the reason and applies it. */
const UNCLASSIFIED = createDecorator<string>({
  kind: "unclassified",
  target: DecoratorTarget.Field,
  kinds: SHAPE_KINDS,
});

/**
 * Records why a personal- or secret-looking field needs no `@Classified` class.
 *
 * @param reason - one sentence a reviewer can check, such as "SHA-256 of the token; the token is never stored".
 * @throws TypeError when `reason` is empty or blank.
 * @example
 * ```ts
 * @Unclassified("the SHA-256 of the token, lowercase hex; the token itself is never stored")
 * tokenHash!: string;
 *
 * Unclassified.members(IssuedToken).get("tokenHash"); // "the SHA-256 of the token, ..."
 * ```
 */
export function Unclassified(reason: string): DecoratorFunction {
  if (typeof reason !== "string" || reason.trim() === "")
    throw new TypeError(
      "@Unclassified needs a reason: say in one sentence why the field holds no personal data or usable secret",
    );
  return UNCLASSIFIED(reason.trim());
}

/** The opted-out fields of a class and its ancestors, with their reasons. */
Unclassified.members = (type: AnyClass): ReadonlyMap<string | symbol, string> =>
  UNCLASSIFIED.members(type);

/** The decorator's kind and target, as every recording decorator exposes them. */
Unclassified.kind = UNCLASSIFIED.kind;
Unclassified.target = UNCLASSIFIED.target;
