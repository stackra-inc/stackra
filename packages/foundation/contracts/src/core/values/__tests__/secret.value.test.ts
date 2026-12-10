/**
 * Stackra file contract:
 * Purpose: unit tests of `Secret`: every rendering (string conversion, a template literal, `JSON.stringify`, Node's
 *          `util.inspect`, spreading and `Object.entries`) shows `[redacted]` or nothing, `reveal()` gives the value,
 *          `equals` compares two secrets, and the object is frozen.
 * Boundary: test only; imports the subject through its `#core` alias and the runner through @stackra/testing.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0147 (amendment 2026-12-09, STA-3957).
 */
import { inspect } from "node:util";

import { describe, expect, it } from "@stackra/testing";

import { Secret } from "#core/values/secret.value";

// A made-up canary; no provider prefix, so the secret scan does not flag the fixture.
const VALUE = "canary-secret-0123456789";

describe("Secret", () => {
  it("never renders its value", () => {
    const secret = Secret.of(VALUE);
    expect(String(secret)).toBe("[redacted]");
    expect(`key=${secret}`).toBe("key=[redacted]");
    expect(JSON.stringify({ secret })).toBe('{"secret":"[redacted]"}');
    expect(inspect({ secret })).not.toContain(VALUE);
    expect(inspect(secret)).toBe("[redacted]");
    expect({ ...secret }).toEqual({});
    expect(Object.entries(secret)).toEqual([]);
  });

  it("gives the value only through reveal", () => {
    const secret = Secret.of(VALUE);
    expect(secret.reveal()).toBe(VALUE);
    expect(secret.empty).toBe(false);
    expect(Secret.of("").empty).toBe(true);
  });

  it("compares two secrets by value", () => {
    expect(Secret.of(VALUE).equals(Secret.of(VALUE))).toBe(true);
    expect(Secret.of(VALUE).equals(Secret.of(`${VALUE}x`))).toBe(false);
    expect(Secret.of("abc").equals(Secret.of("abd"))).toBe(false);
  });

  it("is a frozen value recognised by is()", () => {
    const secret = Secret.of(VALUE);
    expect(Object.isFrozen(secret)).toBe(true);
    expect(Secret.is(secret)).toBe(true);
    expect(Secret.is(VALUE)).toBe(false);
  });
});
