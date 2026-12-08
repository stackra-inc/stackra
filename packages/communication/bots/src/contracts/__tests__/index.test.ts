/**
 * Stackra file contract:
 * Purpose: the consumer contract of the `./contracts` entry: its ports and enums are exported, and `.` exports none
 *          of them.
 * Boundary: test only; imports the stand-in barrels through their aliases.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (decision 15); STA-3700.
 */
import { describe, expect, it } from "@stackra/testing";

import * as contracts from "#contracts/index";
import * as core from "#core/index";

describe("@stackra/bots/contracts", () => {
  it("exports exactly its ports and enums", () => {
    expect(Object.keys(contracts).sort()).toEqual([
      "TelegramBotApi",
      "TelegramLinks",
      "TelegramUpdateClaims",
      "TelegramWebhookHealth",
    ]);
  });

  it("is the only entry that exports them", () => {
    for (const name of Object.keys(contracts)) expect(name in core).toBe(false);
  });
});
