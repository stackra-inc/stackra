/**
 * Stackra file contract:
 * Purpose: `StoreReviewSignInConfig`, the configuration of the store review sign-in (key
 *          `identity.store_review_sign_in`): the one review address App Review and Google Play review sign in with,
 *          the fixed code that address accepts (the `IDENTITY_STORE_REVIEW_CODE` secret), the code's length and the
 *          checks a minute and a day it allows across every network address together.
 * Boundary: a configuration class over `StoreReviewSignInOptions` with no env map. The address is a setting (runway's
 *           `config.identity.store_review_sign_in`, or the dashboard's config layer); the code is a secret from the
 *           secret store and never a config value or code. Empty address: the feature is off. Address without a
 *           valid code: that address is refused (fails closed). Read by `StoreReviewSignInService` only; server only.
 * Runtime: isomorphic
 * Governing contract: STA-3694; ADR 0173 (secrets are names); ADR 0294 (decisions 19 and 20).
 */
import { Config } from "@stackra/config";

import { StoreReviewSignInOptions } from "#core/schemas/store-review-sign-in-options.schema";

/**
 * The store review sign-in configuration.
 *
 * @example
 * import { StoreReviewSignInConfig as BaseStoreReviewSignInConfig } from "@stackra/identity";
 *
 * export class StoreReviewSignInConfig extends BaseStoreReviewSignInConfig {
 *   override checksPerMinute = 3;
 * }
 */
export class StoreReviewSignInConfig extends Config({ schema: StoreReviewSignInOptions }) {}
