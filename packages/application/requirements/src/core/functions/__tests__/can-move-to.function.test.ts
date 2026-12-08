/**
 * Stackra file contract:
 * Purpose: unit tests of `canMoveTo`: the allowed status moves and the refused ones.
 * Boundary: test only; pure function.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3735.
 */
import { describe, expect, it } from "@stackra/testing";

import { canMoveTo } from "#core/functions/can-move-to.function";

describe("canMoveTo", () => {
  it("allows the forward moves, the resume and the reopen", () => {
    expect(canMoveTo("not_started", "in_progress")).toBe(true);
    expect(canMoveTo("not_started", "done")).toBe(true);
    expect(canMoveTo("in_progress", "waiting_on_store")).toBe(true);
    expect(canMoveTo("waiting_on_store", "in_progress")).toBe(true);
    expect(canMoveTo("waiting_on_store", "done")).toBe(true);
    expect(canMoveTo("done", "in_progress")).toBe(true);
  });

  it("refuses a same-status move, a jump to waiting and a move back to not started", () => {
    expect(canMoveTo("done", "done")).toBe(false);
    expect(canMoveTo("not_started", "waiting_on_store")).toBe(false);
    expect(canMoveTo("in_progress", "not_started")).toBe(false);
    expect(canMoveTo("done", "waiting_on_store")).toBe(false);
  });
});
