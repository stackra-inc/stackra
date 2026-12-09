/**
 * Stackra file contract:
 * Purpose: unit and type tests of `optional` and the `Optional` and `OptionalToken` types: one frozen token per wrapped
 *          token (a class or a named token), a nested wrapper refused, and `Optional<T>` admitting `undefined`.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0294 (decision 17 as
 *                     amended on 9 Dec 2026); STA-3985.
 */
import { Port } from "@stackra/contracts";
import { describe, expect, expectTypeOf, it } from "@stackra/testing";

import { named } from "#core/functions/named.function";
import { optional } from "#core/functions/optional.function";
import type { Optional } from "#core/types/optional.type";
import type { OptionalToken } from "#core/types/optional-token.type";
import type { Token } from "#core/types/token.type";

abstract class Ledger extends Port {
  abstract balance(): number;
}

abstract class Cache extends Port {}

describe("optional", () => {
  it("gives one frozen token per wrapped class", () => {
    const token = optional(Ledger);
    expect(token).toEqual({ optional: Ledger });
    expect(optional(Ledger)).toBe(token);
    expect(optional(Cache)).not.toBe(token);
    expect(Object.isFrozen(token)).toBe(true);
  });

  it("wraps a named token, one per name", () => {
    const primary = optional(named(Ledger, "primary"));
    expect(primary.optional).toBe(named(Ledger, "primary"));
    expect(optional(named(Ledger, "primary"))).toBe(primary);
    expect(optional(named(Ledger, "secondary"))).not.toBe(primary);
  });

  it("refuses to wrap an optional token", () => {
    const nested = optional(Ledger) as unknown as Token;
    expect(() => optional(nested)).toThrow(TypeError);
  });

  it("types the token and the parameter", () => {
    expectTypeOf(optional(Ledger)).toEqualTypeOf<OptionalToken<Ledger>>();
    expectTypeOf<Optional<Ledger>>().toEqualTypeOf<Ledger | undefined>();
  });
});
