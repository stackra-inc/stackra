/**
 * Stackra file contract:
 * Purpose: unit tests of `AssistantRefusal`: the thirteen codes in order, and the five that close the socket each carry
 *          a close code in the 4400 to 4499 refusal range, which the client never reconnects after.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 11 and 13).
 */
import { Enum } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { AssistantRefusal } from "#contracts/wire/assistant-refusal.enum";

describe("AssistantRefusal", () => {
  it("holds the refusal codes in order", () => {
    expect(Enum.values(AssistantRefusal)).toEqual([
      "unauthenticated",
      "forbidden",
      "thread_not_found",
      "replay_gone",
      "disabled",
      "invalid_message",
      "busy",
      "rate_limited",
      "over_budget",
      "decision_expired",
      "decision_used",
      "mode_not_offered",
      "write_failed",
    ]);
  });

  it("gives every closing refusal a close code in the refusal range", () => {
    const closing = Enum.values(AssistantRefusal).flatMap((code) => {
      const meta: { readonly closeCode?: number } = Enum.meta(AssistantRefusal, code);
      return meta.closeCode === undefined ? [] : [[code, meta.closeCode] as const];
    });
    expect(closing).toEqual([
      ["unauthenticated", 4401],
      ["forbidden", 4403],
      ["thread_not_found", 4404],
      ["replay_gone", 4410],
      ["disabled", 4423],
    ]);
    for (const [, closeCode] of closing) expect(closeCode >= 4400 && closeCode < 4500).toBe(true);
  });
});
