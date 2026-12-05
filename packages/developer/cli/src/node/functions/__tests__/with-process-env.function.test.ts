/**
 * Stackra file contract:
 * Purpose: unit tests of `withProcessEnv`: the overlay is in `process.env` while the work runs, and afterwards every
 *          touched variable is back as it was (a set one restored, an unset one deleted), also when the work throws.
 * Boundary: test only; touches two test-only variable names and restores them.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3299.
 */
import { afterEach, describe, expect, it } from "@stackra/testing";

import { withProcessEnv } from "#node/functions/with-process-env.function";

afterEach(() => {
  delete process.env["STACKRA_TEST_SET"];
  delete process.env["STACKRA_TEST_UNSET"];
});

describe(withProcessEnv, () => {
  it("sets the overlay for the work and restores every variable after it", async () => {
    process.env["STACKRA_TEST_SET"] = "before";
    const seen = await withProcessEnv(
      { STACKRA_TEST_SET: "during", STACKRA_TEST_UNSET: "during" },
      () => Promise.resolve([process.env["STACKRA_TEST_SET"], process.env["STACKRA_TEST_UNSET"]]),
    );
    expect(seen).toEqual(["during", "during"]);
    expect(process.env["STACKRA_TEST_SET"]).toBe("before");
    expect("STACKRA_TEST_UNSET" in process.env).toBe(false);
  });

  it("restores the variables when the work throws", async () => {
    await expect(
      withProcessEnv({ STACKRA_TEST_UNSET: "during" }, () => Promise.reject(new Error("boom"))),
    ).rejects.toThrow("boom");
    expect("STACKRA_TEST_UNSET" in process.env).toBe(false);
  });
});
