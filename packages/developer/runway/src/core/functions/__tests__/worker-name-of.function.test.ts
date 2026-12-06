/**
 * Stackra file contract:
 * Purpose: unit tests of `workerNameOf`: the default template gives `<member>-<environment>`, a custom template is
 *          honoured, and a name Cloudflare would refuse is refused with the setting's path.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 2).
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { workerNameOf } from "#core/functions/worker-name-of.function";

describe("workerNameOf", () => {
  it("renders the template", () => {
    expect(workerNameOf("{member}-{environment}", "example", "staging")).toBe("example-staging");
    expect(workerNameOf("acme-{member}", "example", "production")).toBe("acme-example");
  });

  it("refuses a name over 63 characters or ending in a dash", () => {
    expect(() => workerNameOf("{member}-{environment}", "a".repeat(60), "staging")).toThrow(
      RunwayInvalidError,
    );
    expect(() => workerNameOf("{member}-", "example", "staging")).toThrow(/is not a Worker name/);
  });
});
