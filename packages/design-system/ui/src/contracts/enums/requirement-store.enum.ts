/**
 * Stackra file contract:
 * Purpose: the app stores a member's own branded app is published to, each with its own Requirements Center
 *          checklist: `app_store` (Apple's App Store) and `google_play` (Google Play).
 * Boundary: the values only; the store names a person reads come from the `ui::requirements.store_*` catalogue keys,
 *           never from these values. Which requirements a store has is data from the server (`@stackra/requirements`).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0545 (white-label Apple publishing); STA-3735.
 */

/** The app stores the Requirements Center tracks. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the stores carry no labels here.
export const RequirementStore = Object.freeze(["app_store", "google_play"] as const);

/** One app store. */
export type RequirementStore = (typeof RequirementStore)[number];
