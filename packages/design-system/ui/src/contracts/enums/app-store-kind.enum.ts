/**
 * Stackra file contract:
 * Purpose: the app stores a `StoreAccountConnection` can show: Apple's App Store (an App Store Connect team) and
 *          Google Play (a Play Console developer account).
 * Boundary: the values only; the same codes as `MobileStore` in `@stackra/integrations/contracts`, which this package
 *           does not import. Each runtime names them in the member's language.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0128 (enums as frozen tuples); app-shells D14; STA-3666.
 */

/** The app stores. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the stores carry no labels.
export const AppStoreKind = Object.freeze(["app_store", "google_play"] as const);

/** One app store. */
export type AppStoreKind = (typeof AppStoreKind)[number];
