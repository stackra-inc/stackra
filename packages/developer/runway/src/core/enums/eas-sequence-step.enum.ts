/**
 * Stackra file contract:
 * Purpose: `EasSequenceStep`, the steps of the non-interactive EAS sequence in the order they must be in place
 *          (STA-3701): the App Store Connect app id in `eas.json`, an App Store Connect API key linked on Expo, the
 *          Apple team variables, the first Android upload by hand, and the profile refresh after a capability change.
 * Boundary: an `Enum.of` value plus the type of the same name; the words of each step are `EAS_SEQUENCE`'s.
 * Runtime: isomorphic
 * Governing contract: STA-3701; ADR 0128 (`Enum.of`); ADR 0231 (kebab-case codes).
 */
import { Enum } from "@stackra/contracts";

/** One step of the non-interactive EAS sequence. */
export const EasSequenceStep = Enum.of({
  /** `submit.<profile>.ios.ascAppId` in `eas.json`. */
  AscAppId: "asc-app-id",
  /** An App Store Connect API key linked on Expo (or named in the submit profile). */
  AscApiKey: "asc-api-key",
  /** `EXPO_APPLE_TEAM_ID` and `EXPO_APPLE_TEAM_TYPE`, from the app's non-secret config. */
  AppleTeam: "apple-team",
  /** The first Android `.aab` uploaded to Play by hand, before the API can submit. */
  AndroidFirstUpload: "android-first-upload",
  /** A capability change (Sign in with Apple) needs a refreshed provisioning profile. */
  ProfileRefresh: "profile-refresh",
});

/** One of the codes above. */
export type EasSequenceStep = Enum.Value<typeof EasSequenceStep>;
