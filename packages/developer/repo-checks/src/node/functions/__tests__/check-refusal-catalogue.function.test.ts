/**
 * Stackra file contract:
 * Purpose: unit tests of `checkRefusalCatalogue` and `codeOfRefusalClass`: a refusal class with no Runtime row and a
 *          row with no class are findings; tests, other sections and a checkout without the page are not; codes derive
 *          from class names as `refusalCode` does.
 * Boundary: test only; pure functions over an in-memory file map.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0232 (enforcement amendment of 2026-12-09); STA-3950.
 */
import { describe, expect, it } from "@stackra/testing";

import { ERROR_CODES_PAGE_PATH } from "#node/constants/error-codes-page.constant";
import { checkRefusalCatalogue } from "#node/functions/check-refusal-catalogue.function";
import { codeOfRefusalClass } from "#node/functions/code-of-refusal-class.function";

/** The page, with a Gen row that must not count and a Runtime section. */
const PAGE = [
  "## Gen",
  "",
  "| `payment_declined` | a gen code | fix |",
  "",
  "## Runtime",
  "",
  "### Unavailable refusals (503)",
  "",
  "| Code | Cause | Fix |",
  "| --- | --- | --- |",
  "| `payment_unknown` | The provider did not answer. | Retry. |",
  "| `stale_row` | Nothing declares it. | Remove it. |",
].join("\n");

/** Builds the reader over `files`. */
const reader =
  (files: Record<string, string>) =>
  (path: string): string =>
    files[path] ?? "";

describe("checkRefusalCatalogue", () => {
  it("finds a refusal with no row and a row with no refusal", () => {
    const files = {
      [ERROR_CODES_PAGE_PATH]: PAGE,
      "packages/commerce/payments/src/core/errors/payment-unknown.error.ts":
        "export class PaymentUnknownError extends Refusal({ kind: ErrorKind.Unavailable }) {}",
      "packages/commerce/payments/src/core/errors/payment-declined.error.ts":
        "export class PaymentDeclinedError extends Refusal({\n  kind: ErrorKind.FailedPrecondition,\n}) {}",
      "packages/commerce/payments/src/core/errors/__tests__/x.test.ts":
        "class FixtureOnlyError extends Refusal({ kind: ErrorKind.Internal }) {}",
      "packages/commerce/payments/src/core/errors/plain.error.ts":
        "export class PlainError extends Error {}",
    };

    const findings = checkRefusalCatalogue(Object.keys(files), reader(files));

    expect(findings).toHaveLength(2);
    expect(findings[0]).toMatch(/^payment_declined \(PaymentDeclinedError, packages\/commerce/);
    expect(findings[1]).toMatch(/^stale_row: listed in the Runtime section/);
  });

  it("finds nothing in a checkout without the page", () => {
    const files = {
      "packages/a/b/src/x.error.ts":
        "export class XError extends Refusal({ kind: ErrorKind.Internal }) {}",
    };

    expect(checkRefusalCatalogue(Object.keys(files), reader(files))).toEqual([]);
  });
});

describe("codeOfRefusalClass", () => {
  it.each([
    ["PaymentUnknownError", "payment_unknown"],
    ["NotAMemberError", "not_a_member"],
    ["HTTPTimeoutError", "http_timeout"],
  ])("%s is %s", (name, code) => {
    expect(codeOfRefusalClass(name)).toBe(code);
  });

  it("refuses a name that is not a refusal class name", () => {
    expect(codeOfRefusalClass("Error")).toBeUndefined();
    expect(codeOfRefusalClass("payment")).toBeUndefined();
  });
});
