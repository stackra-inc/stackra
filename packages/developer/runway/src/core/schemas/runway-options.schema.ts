/**
 * Stackra file contract:
 * Purpose: `RunwayOptions`, the options shape of `RunwayConfig`: what the runway providers need beyond the runway
 *          itself: the Encore Cloud app id and working tree, and the folders of the mobile and docs apps.
 * Boundary: a shape class: fields and defaults only; `RunwayConfig$` mirrors it and is the schema `buildConfig`
 *           validates with. The engine-cloud app id is empty until set, from the environment only
 *           (`ENGINE_APP_VARIABLE`; the runway file's engine block is removed in 0.34.0); the folders are relative to
 *           the repository root.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (decision 3: the providers); ADR 0294 (decision 19).
 */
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

  /** The docs app's folder, whose prerendered site the `fumadocs` provider publishes. */
  fumadocsProjectDir = "apps/docs";
}
