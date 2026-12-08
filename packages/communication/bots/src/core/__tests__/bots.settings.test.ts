/**
 * Stackra file contract:
 * Purpose: unit tests of `BotsSettings`: the defaults fail closed (allow-list on and empty) and give the link code ten
 *          minutes and a single use.
 * Boundary: test only; constructs the settings group.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3700 (acceptance criteria 1 and 2).
 */
import { describe, expect, it } from "@stackra/testing";

import { BotsSettings } from "#core/bots.settings";
import { telegramAccessOf } from "#core/functions/telegram-access-of.function";

describe("BotsSettings", () => {
  it("defaults to a closed allow-list and a single-use ten-minute code", () => {
    expect(telegramAccessOf(new BotsSettings())).toEqual({
      allowListOn: true,
      allowList: [],
      linkCodeMinutes: 10,
      linkCodeSingleUse: true,
    });
  });
});
