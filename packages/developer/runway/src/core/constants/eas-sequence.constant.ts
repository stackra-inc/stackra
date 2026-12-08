/**
 * Stackra file contract:
 * Purpose: `EAS_SEQUENCE`, the non-interactive EAS sequence in order (STA-3701): for each step, what it is, which
 *          platform and action need it, and the fix the preflight prints when it is missing. The docs list the same
 *          steps in the same order.
 * Boundary: a constant only; operator guidance, no secret. Tanel learned this sequence by failing at launch (8 Dec
 *           2026): without each step, `eas build` or `eas submit --non-interactive` stops on a prompt it cannot
 *           answer, or signs with a stale profile.
 * Runtime: isomorphic
 * Governing contract: STA-3701; ADR 0482 (EAS submit).
 */
import { EasSequenceStep } from "#core/enums/eas-sequence-step.enum";

/** One step of the sequence. */
type Step = {
  readonly step: EasSequenceStep;
  /** Short title, as the docs list it. */
  readonly title: string;
  /** Which platform needs it. */
  readonly platform: "ios" | "android";
  /** Which EAS command needs it. */
  readonly action: "build" | "submit";
  /** How to put it in place. */
  readonly fix: string;
};

/** The sequence, in the order it must be in place. */
export const EAS_SEQUENCE: readonly Step[] = Object.freeze([
  {
    step: EasSequenceStep.AscAppId,
    title: "App Store Connect app id in eas.json",
    platform: "ios",
    action: "submit",
    fix: "create the app in App Store Connect, then set submit.<profile>.ios.ascAppId in eas.json to its Apple ID (the number under App Information)",
  },
  {
    step: EasSequenceStep.AscApiKey,
    title: "App Store Connect API key linked on Expo",
    platform: "ios",
    action: "submit",
    fix: "create an App Store Connect API key (Users and Access, Integrations, App Manager role), link it on expo.dev (the project, Credentials, iOS, App Store Connect API Key), then record it in runway.yaml as mobile.<app>.eas.ascApiKey: expo; or name it in the submit profile (ascApiKeyPath, ascApiKeyIssuerId, ascApiKeyId)",
  },
  {
    step: EasSequenceStep.AppleTeam,
    title: "EXPO_APPLE_TEAM_ID and EXPO_APPLE_TEAM_TYPE",
    platform: "ios",
    action: "build",
    fix: "set mobile.<app>.identity.ios.team to the Apple team id and mobile.<app>.eas.appleTeamType to COMPANY_OR_ORGANIZATION, INDIVIDUAL or IN_HOUSE in runway.yaml; Runway passes them to eas as EXPO_APPLE_TEAM_ID and EXPO_APPLE_TEAM_TYPE",
  },
  {
    step: EasSequenceStep.AndroidFirstUpload,
    title: "First Android .aab uploaded by hand",
    platform: "android",
    action: "submit",
    fix: "download the first production .aab from EAS, upload it by hand in Play Console (the app, Testing, Internal testing, Create new release), then set mobile.<app>.stores.google.firstUpload: done in runway.yaml; Play accepts API submissions only after that",
  },
  {
    step: EasSequenceStep.ProfileRefresh,
    title: "Refresh the profile after a capability change",
    platform: "ios",
    action: "build",
    fix: "the next build must regenerate the provisioning profile: keep EXPO_APPLE_TEAM_ID and EXPO_APPLE_TEAM_TYPE set (EAS then syncs the capabilities), or remove the old profile on expo.dev (Credentials, iOS, Provisioning Profile) before the build",
  },
]);
