/**
 * Stackra file contract:
 * Purpose: `GooglePlayIntegrityOptions`, the shape of `GooglePlayIntegrityConfig`: the Android package a verdict must
 *          name, the Google service account key from the `IDENTITY_PLAY_INTEGRITY_SERVICE_ACCOUNT` secret, how old a
 *          verdict may be, whether only a Play-recognised app passes, and how long the driver waits for Google
 *          (STA-3682, lifted from tanel-hq/agentic #172).
 * Boundary: a shape class; it registers this package's own schema (`GOOGLE_PLAY_INTEGRITY_CONFIG_SCHEMA`) when the
 *           module loads. The key is never logged, returned or stored by this package; only
 *           `GooglePlayIntegrityVerifierDriver` reads it, to sign its token request to Google. Server only.
 * Runtime: isomorphic
 * Governing contract: STA-3682; ADR 0173; ADR 0294 (decisions 19 and 26).
 */
import { Secret } from "@stackra/config";
import { Int, registerSchemas, Schema } from "@stackra/validation";

import { GOOGLE_PLAY_INTEGRITY_CONFIG_SCHEMA } from "#core/constants/google-play-integrity-config-schema.constant";

/**
 * The Play Integrity verifier settings.
 *
 * @example
 * export class GooglePlayIntegrityConfig extends BaseGooglePlayIntegrityConfig {
 *   override packageName = "com.acme.app";
 * }
 */
export class GooglePlayIntegrityOptions extends Schema {
  /**
   * The Google service account key file (JSON with `client_email` and `private_key`) of the Cloud project the app is
   * linked to in Play Console, with the Play Integrity API enabled; empty until the owner sets the secret, and while
   * it is empty every Android proof is `unverifiable`.
   */
  @Secret("IDENTITY_PLAY_INTEGRITY_SERVICE_ACCOUNT")
  serviceAccount = "";

  /** Seconds a verdict may be old, counted from when Play made it; the challenge lives five minutes by default. */
  @Int({
    min: 30,
    max: 3600,
  })
  maxAgeSeconds = 300;

  /** Seconds the driver waits for each of Google's answers before the proof is `unverifiable`. */
  @Int({
    min: 1,
    max: 30,
  })
  timeoutSeconds = 5;

  /** Whether only an app Play recognises (installed from Play, unmodified) passes; off only for internal sideloads. */
  requirePlayRecognized = true;

  /** The app's Android package (`com.acme.app`), from its runway identity; empty until runway sets it. */
  packageName = "";
}

registerSchemas([[GooglePlayIntegrityOptions, GOOGLE_PLAY_INTEGRITY_CONFIG_SCHEMA]]);
