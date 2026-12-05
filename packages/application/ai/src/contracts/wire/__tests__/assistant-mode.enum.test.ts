/**
 * Stackra file contract:
 * Purpose: unit tests of the turn vocabulary on the wire: `AssistantMode` (ask, act, plan, build), joined by
 *          `DecisionChoice` (approve, change, reject) and `AskMode` (single, multiple, yes or no, text), each holding
 *          exactly its snake_case codes in order.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0231; ADR 0538 (decisions 11 and 23).
 */
import { Enum } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { AskMode } from "#contracts/wire/ask-mode.enum";
import { AssistantMode } from "#contracts/wire/assistant-mode.enum";
import { DecisionChoice } from "#contracts/wire/decision-choice.enum";

describe("AssistantMode", () => {
  it("holds the turn modes", () => {
    expect(Enum.values(AssistantMode)).toEqual(["ask", "act", "plan", "build"]);
  });

  it("is joined by the decision choices and the ask forms", () => {
    expect(Enum.values(DecisionChoice)).toEqual(["approve", "change", "reject"]);
    expect(Enum.values(AskMode)).toEqual(["single", "multiple", "yes_no", "text"]);
  });
});
