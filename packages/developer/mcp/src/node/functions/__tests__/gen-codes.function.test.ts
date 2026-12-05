/**
 * Stackra file contract:
 * Purpose: unit tests of `genCodes`: the code after each finding's severity, once each in order of first appearance,
 *          from gen's refusal and warning lines; a word longer than the catalogue's 64-character cap, or text that
 *          is no finding, is not a code.
 * Boundary: test only; pure input.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3294 questions 7 and 8.
 */
import { describe, expect, it } from "@stackra/testing";

import { genCodes } from "#node/functions/gen-codes.function";

describe("genCodes", () => {
  it("reads each finding's code once, in order", () => {
    const output = [
      "services/desk/src/a.ts:3:1 error empty_module NotesModule: states nothing",
      "  fix: delete it",
      "warning: services/desk/src/b.ts:1:1 warning action_without_workflow X: y",
      "services/desk/src/c.ts:9:2 staged idempotency_missing Y: z",
      "services/desk/src/a.ts:4:1 error empty_module Other: again",
    ].join("\n");
    expect(genCodes(output)).toEqual([
      "empty_module",
      "action_without_workflow",
      "idempotency_missing",
    ]);
  });

  it("leaves out a word past the code cap and text with no finding", () => {
    expect(genCodes(`a.ts error ${"x_".repeat(40)}y Z: w\nwrote services/desk: 4 files\n`)).toEqual(
      [],
    );
  });
});
