/**
 * Stackra file contract:
 * Purpose: unit tests of the moderation helpers and settings: item keys, the claim rule, the settings' defaults and
 *          their conversion to rules.
 * Boundary: test only; pure functions.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3547.
 */
import { describe, expect, it } from "@stackra/testing";

import { ContentVisibility } from "#contracts/enums/content-visibility.enum";
import { ModerationStatus } from "#contracts/enums/moderation-status.enum";
import type { ModerationCase } from "#contracts/types/moderation-case.type";
import { contentKeyOf } from "#core/functions/content-key-of.function";
import { isClaimLive } from "#core/functions/is-claim-live.function";
import { moderationRulesOf } from "#core/functions/moderation-rules-of.function";
import { ModerationSettings } from "#core/moderation.settings";

const t0 = new Date("2026-12-08T10:00:00Z");

/** A case claimed by `stf_1` at `t0`. */
const claimed: ModerationCase = {
  target: { kind: "photo", id: "pho_1" },
  status: ModerationStatus.InReview,
  openReports: 1,
  reasons: {},
  firstReportedAt: t0,
  lastReportedAt: t0,
  claimedBy: "stf_1",
  claimedAt: t0,
  visibility: ContentVisibility.Visible,
};

describe("moderation helpers", () => {
  it("keys an item by kind and id", () => {
    expect(contentKeyOf({ kind: "photo", id: "pho_1" })).toBe("photo:pho_1");
  });

  it("holds a claim against others until it lapses, never against its holder or an open case", () => {
    expect(isClaimLive(claimed, "stf_2", new Date(t0.getTime() + 29 * 60_000), 30)).toBe(true);
    expect(isClaimLive(claimed, "stf_2", new Date(t0.getTime() + 30 * 60_000), 30)).toBe(false);
    expect(isClaimLive(claimed, "stf_1", t0, 30)).toBe(false);
    expect(isClaimLive({ ...claimed, status: ModerationStatus.Open }, "stf_2", t0, 30)).toBe(false);
  });

  it("defaults to hiding at five reports and thirty-minute claims", () => {
    expect(moderationRulesOf(new ModerationSettings())).toEqual({
      autoHideThreshold: 5,
      claimMinutes: 30,
    });
  });
});
