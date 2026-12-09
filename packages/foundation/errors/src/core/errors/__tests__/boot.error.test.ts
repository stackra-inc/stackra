/**
 * Stackra file contract:
 * Purpose: unit tests of `BootError`: built with `create`, it is an `Error` named `BootError` with the given message,
 *          keeps its cause on the chain when given one, and is never a refusal.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269; ADR 0232 (enforcement amendment of 2026-12-09); STA-3950.
 */
import { describe, expect, it } from "@stackra/testing";

import { BootError } from "#core/errors/boot.error";
import { isRefusal } from "#core/functions/is-refusal.function";

describe("BootError", () => {
  it("is a named Error with the message, and not a refusal", () => {
    const error = BootError.create("queue: no driver is bound for QueuePort");

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(BootError);
    expect(error.name).toBe("BootError");
    expect(error.message).toBe("queue: no driver is bound for QueuePort");
    expect("cause" in error).toBe(false);
    expect(isRefusal(error)).toBe(false);
  });

  it("keeps the cause it is given", () => {
    const cause = new SyntaxError("bad json");

    expect(BootError.create("config: runway.yaml is not valid", { cause }).cause).toBe(cause);
  });
});
