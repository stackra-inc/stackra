/**
 * Stackra file contract:
 * Purpose: tests of `codeString`: ordinary values keep their JSON form, and the characters that could end or break
 *          generated code are escaped while the literal still evaluates to the same string.
 * Boundary: unit tests only.
 * Runtime: node
 * Governing contract: STA-3975 (SEC-08, CodeQL js/bad-code-sanitization).
 */
import { describe, expect, it } from "vitest";

import { codeString } from "#core/functions/code-string.function";

describe("codeString", () => {
  it("keeps the JSON form of an ordinary specifier", () => {
    expect(codeString("../../app/resources/order.resource.ts")).toBe(
      JSON.stringify("../../app/resources/order.resource.ts"),
    );
  });

  it("escapes <, >, U+2028 and U+2029, and still reads back as the same string", () => {
    const value = "</script>\u2028\u2029";
    const literal = codeString(value);
    expect(literal).not.toMatch(/[<>\u2028\u2029]/);
    expect(JSON.parse(literal)).toBe(value);
  });
});
