/**
 * Stackra file contract:
 * Purpose: unit tests of `platformConstant`: the closed set of `Duration.*` and `Money.*` constructors evaluated as
 *          the runtime builds them, the wire value and code each default carries, wrong argument types and callees
 *          outside the set refused, and a constructor's own refusal thrown. A parity test holds gen's own `Money.*`
 *          evaluation (STA-3932: gen no longer installs `@stackra/money`) equal to `@stackra/money`'s, a dev dependency
 *          here, value for value and refusal for refusal.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (decision 26).
 */
import { Money } from "@stackra/money";
import { describe, expect, it } from "@stackra/testing";

import { platformConstant } from "#core/functions/platform-constant.function";

describe("platformConstant", () => {
  it("evaluates durations to canonical ISO 8601", () => {
    expect(platformConstant("Duration.minutes", [5])).toEqual({
      value: "PT5M",
      code: 'duration("PT5M")',
      imports: [["duration", "@stackra/validation"]],
    });
    expect(platformConstant("Duration.parse", ["PT1H"])?.value).toBe("PT1H");
  });

  it("evaluates money to minor units", () => {
    expect(platformConstant("Money.of", ["12.50", "USD"])).toEqual({
      value: { minor: 1250, currency: "USD" },
      code: 'Money.ofMinor(1250, "USD")',
      imports: [["Money", "@stackra/money"]],
    });
    expect(platformConstant("Money.ofMinor", [99, "EUR"])?.value).toEqual({
      minor: 99,
      currency: "EUR",
    });
    expect(platformConstant("Money.zero", ["USD"])?.value).toEqual({ minor: 0, currency: "USD" });
  });

  it("refuses anything outside the set or with the wrong arguments", () => {
    expect(platformConstant("Date.now", [])).toBeUndefined();
    expect(platformConstant("Duration.minutes", ["5"])).toBeUndefined();
    expect(platformConstant("Money.of", [12.5, "USD"])).toBeUndefined();
    expect(() => platformConstant("Money.of", ["1.234", "USD"])).toThrow();
  });

  it("evaluates a translated value to its locale map", () => {
    expect(platformConstant("Translated.of", [{}])).toEqual({
      value: {},
      code: "Translated.of({})",
      imports: [["Translated", "@stackra/model"]],
    });
    expect(platformConstant("Translated.of", [{ en: "Shirt" }])?.value).toEqual({ en: "Shirt" });
    expect(() => platformConstant("Translated.of", [{ en: 1 }])).toThrow(TypeError);
    expect(() => platformConstant("Translated.of", [["en"]])).toThrow(TypeError);
  });
});

/** What `Money` builds for a call, or the message it refuses with. */
const runtime = (callee: string, args: readonly [unknown, unknown?]): unknown => {
  try {
    const [first, second] = args as [never, never];
    const money =
      callee === "Money.of"
        ? Money.of(first, second)
        : callee === "Money.ofMinor"
          ? Money.ofMinor(first, second)
          : Money.zero(first);
    return { minor: money.minor, currency: money.currency };
  } catch (error) {
    return (error as Error).message;
  }
};
/** What gen evaluates for the same call, or the message it refuses with. */
const gen = (callee: string, args: readonly [unknown, unknown?]): unknown => {
  try {
    return platformConstant(callee, args)?.value;
  } catch (error) {
    return (error as Error).message;
  }
};

describe("platformConstant's money evaluation matches @stackra/money (STA-3932)", () => {
  const CASES: readonly (readonly [string, readonly [unknown, unknown?]])[] = [
    ["Money.of", ["12.50", "USD"]],
    ["Money.of", ["12.5", "USD"]],
    ["Money.of", ["-0.01", "EUR"]],
    ["Money.of", ["-0", "EUR"]],
    ["Money.of", ["1000", "JPY"]],
    ["Money.of", ["1.5", "JPY"]],
    ["Money.of", ["1.234", "KWD"]],
    ["Money.of", ["1.2345", "BHD"]],
    ["Money.of", ["0.0001", "CLF"]],
    ["Money.of", ["1.234", "USD"]],
    ["Money.of", ["1,50", "USD"]],
    ["Money.of", ["12.50", "XAU"]],
    ["Money.of", ["12.50", "usd"]],
    ["Money.of", ["90071992547409.92", "USD"]],
    ["Money.of", ["90071992547409.91", "USD"]],
    ["Money.ofMinor", [99, "EUR"]],
    ["Money.ofMinor", [-0, "EUR"]],
    ["Money.ofMinor", [1.5, "EUR"]],
    ["Money.ofMinor", [Number.MAX_SAFE_INTEGER + 1, "EUR"]],
    ["Money.ofMinor", [5, "XXX"]],
    ["Money.zero", ["SAR"]],
    ["Money.zero", ["NOPE"]],
  ];

  it.each(CASES)("%s(%j) is the same in gen and at run time", (callee, args) => {
    expect(gen(callee, args)).toEqual(runtime(callee, args));
  });
});
