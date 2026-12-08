/**
 * Stackra file contract:
 * Purpose: unit tests of `easPreflight` and `appleTeamEnvOf` (STA-3701): each step of the non-interactive EAS sequence
 *          is named when missing, with its fix filled in for the app and profile; an App Store Connect key named in the
 *          submit profile or recorded as linked on Expo passes; an Android build needs no first upload, a submit does;
 *          a capability added since the last release gives a note, not an error; a complete app passes.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3701.
 */
import { describe, expect, it } from "@stackra/testing";

import { EasSequenceStep } from "#core/enums/eas-sequence-step.enum";
import { appleTeamEnvOf } from "#core/functions/apple-team-env-of.function";
import { easPreflight } from "#core/functions/eas-preflight.function";

/** An app with every step of the sequence in place. */
const READY = {
  identity: { ios: { team: "ABCDE12345" } },
  eas: { appleTeamType: "COMPANY_OR_ORGANIZATION", ascApiKey: "expo" },
  stores: { google: { firstUpload: "done" } },
  capabilities: ["push", "apple-sign-in"],
};

/** An eas.json whose production submit profile names the App Store Connect app. */
const EAS_JSON = { submit: { production: { ios: { ascAppId: "6740000000" } } } };

/** The preflight of `config` with `overrides`. */
function check(config: unknown, overrides: Partial<Parameters<typeof easPreflight>[0]> = {}) {
  return easPreflight({
    app: "staff",
    config,
    platform: "all",
    action: "submit",
    profile: "production",
    easJson: EAS_JSON,
    ...overrides,
  });
}

describe(easPreflight, () => {
  /** Every step in place: nothing to say. */
  it("passes an app with the whole sequence in place", () => {
    expect(check(READY)).toEqual([]);
    expect(
      check(READY, { action: "build", previousCapabilities: ["push", "apple-sign-in"] }),
    ).toEqual([]);
  });

  /** An empty app and eas.json: every submit step is named, in the sequence's order, with its fix. */
  it("names every missing step of a submit, with the app and profile in its fix", () => {
    const findings = check({}, { easJson: {} });
    expect(findings.map(({ step, level }) => [step, level])).toEqual([
      [EasSequenceStep.AscAppId, "error"],
      [EasSequenceStep.AscApiKey, "error"],
      [EasSequenceStep.AppleTeam, "error"],
      [EasSequenceStep.AndroidFirstUpload, "error"],
    ]);
    expect(findings[0]?.message).toBe("eas.json has no submit.production.ios.ascAppId");
    expect(findings[1]?.fix).toContain("mobile.staff.eas.ascApiKey: expo");
    expect(findings[2]?.message).toContain("EXPO_APPLE_TEAM_ID and EXPO_APPLE_TEAM_TYPE");
    expect(findings[3]?.fix).toContain("mobile.staff.stores.google.firstUpload: done");
  });

  /** A key named in the submit profile needs no Expo link. */
  it("accepts an App Store Connect key named in the submit profile", () => {
    const config = { ...READY, eas: { appleTeamType: "INDIVIDUAL" } };
    const named = {
      submit: {
        production: {
          ios: {
            ascAppId: "6740000000",
            ascApiKeyPath: "./key.p8",
            ascApiKeyIssuerId: "issuer",
            ascApiKeyId: "KEY123",
          },
        },
      },
    };
    expect(check(config, { easJson: named })).toEqual([]);
    expect(check(config).map((finding) => finding.step)).toEqual([EasSequenceStep.AscApiKey]);
  });

  /** An Android build needs no first upload and no Apple step; an Android submit needs the upload. */
  it("asks for the first Android upload only on an Android submit", () => {
    const config = { ...READY, stores: {} };
    expect(check(config, { platform: "android", action: "build" })).toEqual([]);
    expect(check(config, { platform: "android" }).map((finding) => finding.step)).toEqual([
      EasSequenceStep.AndroidFirstUpload,
    ]);
  });

  /** Sign in with Apple added since the last release: a note to refresh the profile, never an error. */
  it("notes a capability change on an iOS build", () => {
    const findings = check(READY, {
      action: "build",
      platform: "ios",
      previousCapabilities: ["push"],
    });
    expect(findings).toEqual([
      expect.objectContaining({
        step: EasSequenceStep.ProfileRefresh,
        level: "note",
        message: expect.stringContaining("(+apple-sign-in)"),
      }),
    ]);
  });
});

describe(appleTeamEnvOf, () => {
  /** Valid values become the two variables; an invalid one is left out for the preflight to name. */
  it("derives the Apple team variables from the app's config, leaving out an invalid value", () => {
    expect(appleTeamEnvOf(READY)).toEqual({
      EXPO_APPLE_TEAM_ID: "ABCDE12345",
      EXPO_APPLE_TEAM_TYPE: "COMPANY_OR_ORGANIZATION",
    });
    expect(
      appleTeamEnvOf({ identity: { ios: { team: "abc" } }, eas: { appleTeamType: "TEAM" } }),
    ).toEqual({});
  });
});
