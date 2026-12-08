/**
 * Stackra file contract:
 * Purpose: `StoreReviewSignInOptions`, the shape of `StoreReviewSignInConfig`: the review address, the review code from
 *          the `IDENTITY_STORE_REVIEW_CODE` secret, the code's length and the review address's checks a minute and a
 *          day across every network address together (STA-3694, lifted from tanel-hq/agentic's create-auth review
 *          path).
 * Boundary: a shape class; it registers this package's own schema (`STORE_REVIEW_SIGN_IN_CONFIG_SCHEMA`) when the module
 *           loads. The code is never logged, returned or stored by this package; only `StoreReviewSignInService`
 *           compares it, in constant time. Server only: never part of a browser or app build.
 * Runtime: isomorphic
 * Governing contract: STA-3694; ADR 0173; ADR 0294 (decisions 19 and 26).
 */
import { Secret } from "@stackra/config";
import { Int, registerSchemas, Schema } from "@stackra/validation";

import { STORE_REVIEW_SIGN_IN_CONFIG_SCHEMA } from "#core/constants/store-review-sign-in-config-schema.constant";

/**
 * The store review sign-in settings.
 *
 * @example
 * export class StoreReviewSignInConfig extends BaseStoreReviewSignInConfig {
 *   override address = "review@example.com";
 * }
 */
export class StoreReviewSignInOptions extends Schema {
  /** The fixed review code; empty until the secret is set, and while it is empty the review address is refused. */
  @Secret("IDENTITY_STORE_REVIEW_CODE")
  code = "";

  /** Digits the review code has: the same as an emailed code, so the app's code field takes it. */
  @Int({
    min: 6,
    max: 12,
  })
  codeLength = 6;

  /**
   * Code checks for the review address per minute, from every network address together. Its code never changes
   * between sign-ins, so the per-address limits alone would let many network addresses guess it; this counts them all.
   */
  @Int({
    min: 1,
    max: 60,
  })
  checksPerMinute = 5;

  /**
   * Code checks for the review address per day, from every network address together. The per-minute limit alone still
   * allows 7,200 guesses a day, enough to find a six-digit code that never changes within months; this cap keeps a
   * guesser to a few dozen a day while a reviewer needs a handful.
   */
  @Int({
    min: 1,
    max: 1000,
  })
  checksPerDay = 30;

  /**
   * The one review address, trimmed and lower case; empty turns the feature off. Use an address you control and use
   * for nothing else, and type it only into this setting and the two store consoles.
   */
  address = "";
}

registerSchemas([[StoreReviewSignInOptions, STORE_REVIEW_SIGN_IN_CONFIG_SCHEMA]]);
