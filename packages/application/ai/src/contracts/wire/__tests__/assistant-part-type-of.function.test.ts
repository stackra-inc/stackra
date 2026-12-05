/**
 * Stackra file contract:
 * Purpose: unit tests of `assistantPartTypeOf`: a stream chunk maps to the part type it builds, a framing chunk to
 *          `"frame"`, and anything else (an old `data-tamo-*` part, a product's own data part, an unknown chunk, an
 *          inherited object key) to `undefined`.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 10 and 22).
 */
import { describe, expect, it } from "@stackra/testing";

import { assistantPartTypeOf } from "#contracts/wire/assistant-part-type-of.function";

describe("assistantPartTypeOf", () => {
  it("maps stream chunks onto the part they build", () => {
    expect(assistantPartTypeOf("text-delta")).toBe("text");
    expect(assistantPartTypeOf("reasoning-end")).toBe("reasoning");
    expect(assistantPartTypeOf("tool-output-available")).toBe("tool-*");
    expect(assistantPartTypeOf("tool-approval-request")).toBe("tool-approval-request");
    expect(assistantPartTypeOf("finish-step")).toBe("step-start");
    expect(assistantPartTypeOf("data-blocks")).toBe("data-blocks");
  });

  it("names the framing chunks", () => {
    expect(assistantPartTypeOf("start")).toBe("frame");
    expect(assistantPartTypeOf("abort")).toBe("frame");
    expect(assistantPartTypeOf("message-metadata")).toBe("frame");
  });

  it("reads the old Tamo parts as legacy, for one minor", () => {
    expect(assistantPartTypeOf("data-tamo-table")).toBe("legacy");
    expect(assistantPartTypeOf("data-tamo-nope")).toBeUndefined();
  });

  it("refuses everything else", () => {
    expect(assistantPartTypeOf("data-orders")).toBeUndefined();
    expect(assistantPartTypeOf("reset-step")).toBeUndefined();
    expect(assistantPartTypeOf("toString")).toBeUndefined();
    expect(assistantPartTypeOf("")).toBeUndefined();
  });
});
