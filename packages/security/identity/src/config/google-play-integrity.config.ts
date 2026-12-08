/**
 * Stackra file contract:
 * Purpose: `GooglePlayIntegrityConfig`, the configuration of the Google Play Integrity verifier (key
 *          `identity.play_integrity`): the Android package, the Google service account key (the
 *          `IDENTITY_PLAY_INTEGRITY_SERVICE_ACCOUNT` secret), the verdict's maximum age, whether only a Play-recognised
 *          app passes and the wait for Google.
 * Boundary: a configuration class over `GooglePlayIntegrityOptions` with no env map. The package is public and comes from
 *           the app's runway identity (`mobile.<app>.identity.android.package`); the key is a secret from the secret
 *           store and never a config value or code. No package or no key: every Android proof is `unverifiable`, which
 *           monitor mode records and enforce mode treats as unattested. Read by `GooglePlayIntegrityVerifierDriver`
 *           only; server only.
 * Runtime: isomorphic
 * Governing contract: STA-3682; ADR 0173 (secrets are names); ADR 0294 (decisions 19 and 20).
 */
import { Config } from "@stackra/config";

import { GooglePlayIntegrityOptions } from "#core/schemas/google-play-integrity-options.schema";

/**
 * The Play Integrity verifier configuration.
 *
 * @example
 * import { GooglePlayIntegrityConfig as BaseGooglePlayIntegrityConfig } from "@stackra/identity";
 *
 * export class GooglePlayIntegrityConfig extends BaseGooglePlayIntegrityConfig {
 *   override packageName = "com.acme.app";
 * }
 */
export class GooglePlayIntegrityConfig extends Config({ schema: GooglePlayIntegrityOptions }) {}
