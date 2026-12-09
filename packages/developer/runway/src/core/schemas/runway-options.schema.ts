/**
 * Stackra file contract:
 * Purpose: `RunwayOptions`, the options shape of `RunwayConfig`: what the runway providers need beyond the runway
 *          itself: the Encore Cloud app id and working tree, the folders of the mobile and docs apps, and the time a
 *          provider API call is given.
 * Boundary: a shape class: fields and defaults only; `RunwayConfig$` mirrors it and is the schema `buildConfig`
 *           validates with. The engine-cloud app id is empty until set, from the environment only
 *           (`ENGINE_APP_VARIABLE`; the runway file's engine block is removed in 0.34.0); the folders are relative to
 *           the repository root.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (decision 3: the providers); ADR 0294 (decision 19); ADR 0260 (amendment 2026-12-09,
 *                     STA-3923: every outbound call has a configured timeout).
 */
import { Duration } from "@stackra/contracts";
import { Schema } from "@stackra/validation";

/** The options of `RunwayConfig`. */
export class RunwayOptions extends Schema {
  /** The engine-cloud app id the `encore-cloud` provider pushes to, from `ENGINE_APP_VARIABLE`; empty until set. */
  encoreApp = "";

  /** The engine cloud's AWS account id (`ref:<path>` or literal), from `ENGINE_LINK_VARIABLES`; empty until set. */
  encoreAwsAccountId = "";

  /** The external id of the engine cloud's role, from `ENGINE_LINK_VARIABLES`; empty until set. */
  encoreExternalId = "";

  /** The git working tree that holds the commits the engine's cloud receives; empty means the current folder. */
  encoreCwd = "";

  /** The mobile app's folder, where the `eas` provider runs. */
  easProjectDir = "apps/mobile";

  /** The docs app's folder, whose generated site the `mintlify` provider publishes. */
  mintlifyProjectDir = "apps/docs";

  /**
   * The time one provider API call is given for its response headers (Cloudflare, Google, Apple, Expo, Sentry,
   * ZITADEL, Infisical, GitHub, the Encore Cloud API and a smoke check): `30s`, more than the 10 s ordinary default
   * (`OUTBOUND_DEFAULTS.timeout`) because a provider answering a deploy-time write (a Worker upload, a version
   * deployment, a database cluster or an identity-provider change) is routinely slower than a read, and a deploy
   * that fails on a slow answer costs a run. At most five minutes (`OUTBOUND_DEFAULTS.maxTimeout`).
   */
  providerTimeout: Duration = Duration.seconds(30);

  /**
   * The time one Worker script upload or dispatch-namespace API call is given for its response headers
   * (`CloudflareWorkersForPlatformsDriver`): `60s`, twice `providerTimeout`, because a multipart upload of a built
   * Worker bundle is the one runway call whose request body is megabytes; it keeps the 60 s the driver always used.
   * At most five minutes (`OUTBOUND_DEFAULTS.maxTimeout`).
   */
  uploadTimeout: Duration = Duration.seconds(60);
}
