/**
 * Stackra file contract:
 * Purpose: proves each `Tamo*` export of the `./react` and `./contracts` entries has its neutral `Ai*` or `Assistant*`
 *          name (ADR 0538 decision 35), bound to the same value, so a caller may move to the new name with no change
 *          of behaviour while the old one stays for one minor.
 * Boundary: unit tier; imports the entries' stand-in barrels and compares exports, and checks a few types at compile
 *           time. The native entry has the same aliases; React Native does not load in vitest, so its barrel is
 *           checked by typecheck only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0538 (decisions 3 and 35); ADR 0022 (test placement).
 */
import { describe, expect, expectTypeOf, it } from "@stackra/testing";

import * as contracts from "#contracts/index";
import type {
  AiScope,
  AiSlot,
  AssistantMarkContractProps,
  TamoMarkContractProps,
  TamoScope,
  TamoSlot,
} from "#contracts/index";
import * as web from "#react/index";

/** Each old value name and its neutral name, per entry. */
const PAIRS = {
  contracts: [
    ["TamoActionKind", "AiActionKind"],
    ["TamoStatus", "AiStatus"],
  ],
  web: [
    ["TamoAskBox", "AiAskBox"],
    ["TamoButton", "AiButton"],
    ["TamoCollectionTools", "AiCollectionTools"],
    ["TamoDraftReview", "AiDraftReview"],
    ["TamoGhostText", "AiGhostText"],
    ["TamoLauncher", "AiLauncher"],
    ["TamoMark", "AssistantMark"],
    ["TamoMarker", "AiMarker"],
    ["TamoMenu", "AiMenu"],
    ["TamoPanel", "AiPanel"],
    ["TamoStatusLine", "AiStatusLine"],
    ["TamoContext", "AiSlotContext"],
    ["TamoReviewContext", "AiReviewContext"],
    ["useTamo", "useAiSlot"],
    ["useTamoTask", "useAiTask"],
  ],
} as const;

describe("neutral names", () => {
  it.each(PAIRS.contracts)("contracts: %s is %s", (old, neutral) => {
    expect((contracts as Record<string, unknown>)[neutral]).toBe(
      (contracts as Record<string, unknown>)[old],
    );
    expect((contracts as Record<string, unknown>)[neutral]).toBeDefined();
  });

  it.each(PAIRS.web)("react: %s is %s", (old, neutral) => {
    expect((web as Record<string, unknown>)[neutral]).toBe((web as Record<string, unknown>)[old]);
    expect((web as Record<string, unknown>)[neutral]).toBeDefined();
  });

  it("gives the types their neutral names too", () => {
    expectTypeOf<AiSlot>().toEqualTypeOf<TamoSlot>();
    expectTypeOf<AiScope>().toEqualTypeOf<TamoScope>();
    expectTypeOf<AssistantMarkContractProps>().toEqualTypeOf<TamoMarkContractProps>();
  });
});
