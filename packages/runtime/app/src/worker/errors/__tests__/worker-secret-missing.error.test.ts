/**
 * Stackra file contract:
 * Purpose: unit tests of `WorkerSecretMissingError`: a plain error naming the binding and the env name, keeping the
 *          underlying failure as `cause`.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0173 (secrets by name, never logged).
 */
import { isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { WorkerSecretMissingError } from "#worker/errors/worker-secret-missing.error";

describe("WorkerSecretMissingError", () => {
  it("names the binding and the secret, and keeps the cause", () => {
    const cause = new Error("store down");
    const error = new WorkerSecretMissingError(
      "EDGE_KEYS",
      "STACKRA_EDGE_SIGNING_KEYS",
      "could not be read",
      {
        cause,
      },
    );
    expect(isRefusal(error)).toBe(false);
    expect(error.binding).toBe("EDGE_KEYS");
    expect(error.secret).toBe("STACKRA_EDGE_SIGNING_KEYS");
    expect(error.message).toBe(
      "the Secrets Store binding EDGE_KEYS for STACKRA_EDGE_SIGNING_KEYS could not be read",
    );
    expect(error.cause).toBe(cause);
  });
});
