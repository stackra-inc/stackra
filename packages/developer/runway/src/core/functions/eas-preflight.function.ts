/**
 * Stackra file contract:
 * Purpose: `easPreflight(input)`, the check of the whole non-interactive EAS sequence (`EAS_SEQUENCE`, STA-3701)
 *          before `eas build` or `eas submit` of one mobile app: for an iOS submit, `submit.<profile>.ios.ascAppId` in
 *          `eas.json` and an App Store Connect API key (named in the submit profile, or linked on Expo and recorded as
 *          `mobile.<app>.eas.ascApiKey: expo`); for any iOS job, the Apple team id and type (`appleTeamEnvOf`); for an
 *          Android submit, the first `.aab` uploaded by hand (`mobile.<app>.stores.google.firstUpload: done`); and for
 *          an iOS build whose capabilities changed since `previousCapabilities`, a note to refresh the profile.
 * Boundary: pure; reads config and `eas.json` only, never a secret (the API key is checked by where it is linked).
 *           Each finding names what is missing and its fix, with the app and profile filled in; `error` findings stop
 *           the job before eas runs, so it never stops on a prompt.
 * Runtime: isomorphic
 * Governing contract: STA-3701; ADR 0482 (EAS submit); ADR 0439 (capability flags).
 */
import { EAS_SEQUENCE } from "#core/constants/eas-sequence.constant";
import { EasSequenceStep } from "#core/enums/eas-sequence-step.enum";
import { appleTeamEnvOf } from "#core/functions/apple-team-env-of.function";
import type { EasPreflightFinding } from "#core/types/eas-preflight-finding.type";

/** `block[key]` when `block` is an object. */
function fieldOf(block: unknown, key: string): unknown {
  return typeof block === "object" && block !== null
    ? (block as Record<string, unknown>)[key]
    : undefined;
}

/** Whether `value` is a non-empty string. */
const filled = (value: unknown): boolean => typeof value === "string" && value.trim() !== "";

/**
 * The preflight findings of one EAS job; empty when the sequence is in place.
 *
 * @param input.app - the app key (`staff`), for the fixes.
 * @param input.config - the app's block of the root runway's `mobile`.
 * @param input.platform - the job's platform.
 * @param input.action - `build` or `submit`.
 * @param input.profile - the build or submit profile (`production`).
 * @param input.easJson - the app's `eas.json`, parsed.
 * @param input.previousCapabilities - the app's capabilities at the last release, when known.
 * @example
 * easPreflight({ app: "staff", config, platform: "ios", action: "submit", profile: "production", easJson });
 * // [{ step: "asc-app-id", level: "error", message: "eas.json has no submit.production.ios.ascAppId", fix: "…" }]
 */
export function easPreflight(input: {
  readonly app: string;
  readonly config: unknown;
  readonly platform: "ios" | "android" | "all";
  readonly action: "build" | "submit";
  readonly profile: string;
  readonly easJson: unknown;
  readonly previousCapabilities?: readonly string[] | undefined;
}): EasPreflightFinding[] {
  const { app, config, action, profile } = input;
  const ios = input.platform !== "android";
  const android = input.platform !== "ios";
  const findings: EasPreflightFinding[] = [];
  const add = (step: EasSequenceStep, level: "error" | "note", message: string) => {
    const fix = (EAS_SEQUENCE.find((entry) => entry.step === step)?.fix ?? "")
      .replaceAll("<app>", app)
      .replaceAll("<profile>", profile);
    findings.push({ step, level, message, fix });
  };
  const submitIos = fieldOf(fieldOf(fieldOf(input.easJson, "submit"), profile), "ios");

  if (ios && action === "submit") {
    if (!filled(fieldOf(submitIos, "ascAppId")))
      add(EasSequenceStep.AscAppId, "error", `eas.json has no submit.${profile}.ios.ascAppId`);
    const named = ["ascApiKeyPath", "ascApiKeyIssuerId", "ascApiKeyId"].every((key) =>
      filled(fieldOf(submitIos, key)),
    );
    if (!named && fieldOf(fieldOf(config, "eas"), "ascApiKey") !== "expo")
      add(
        EasSequenceStep.AscApiKey,
        "error",
        `no App Store Connect API key is linked for ${app}: eas submit would prompt for an Apple login`,
      );
  }

  if (ios) {
    const team = appleTeamEnvOf(config);
    const missing = ["EXPO_APPLE_TEAM_ID", "EXPO_APPLE_TEAM_TYPE"].filter(
      (name) => team[name] === undefined,
    );
    if (missing.length > 0)
      add(
        EasSequenceStep.AppleTeam,
        "error",
        `${missing.join(" and ")} cannot be set for ${app}: without them EAS signs with a stale profile after a capability change`,
      );
  }

  if (
    android &&
    action === "submit" &&
    fieldOf(fieldOf(fieldOf(config, "stores"), "google"), "firstUpload") !== "done"
  )
    add(
      EasSequenceStep.AndroidFirstUpload,
      "error",
      `the first Android upload of ${app} is not recorded as done: Play refuses an API submission until one .aab was uploaded by hand`,
    );

  if (ios && action === "build" && input.previousCapabilities !== undefined) {
    const now = fieldOf(config, "capabilities");
    const current = Array.isArray(now)
      ? now.filter((flag): flag is string => typeof flag === "string")
      : [];
    const before = new Set(input.previousCapabilities);
    const added = current.filter((flag) => !before.has(flag));
    const removed = input.previousCapabilities.filter((flag) => !current.includes(flag));
    if (added.length > 0 || removed.length > 0)
      add(
        EasSequenceStep.ProfileRefresh,
        "note",
        `${app}'s capabilities changed (${[...added.map((flag) => `+${flag}`), ...removed.map((flag) => `-${flag}`)].join(", ")}): this build needs a refreshed provisioning profile`,
      );
  }
  return findings;
}
