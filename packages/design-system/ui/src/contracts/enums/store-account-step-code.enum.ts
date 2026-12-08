/**
 * Stackra file contract:
 * Purpose: the step codes a `StoreAccountConnection` can show: the Google Play service-account invite, the App Store
 *          Connect App Manager invite (with the platform's two steps: accept the invite, create the key), and the
 *          start and check steps both share.
 * Boundary: the values only; the same codes as `StoreInviteStep` in `@stackra/infra-mobile`, which this package does
 *           not import. Each code has its words under `ui::store_account_connection.steps.<code>` in every language.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0128 (enums as frozen tuples); ADR 0439 (decision 8); STA-3666.
 */

/** The store-account step codes. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the words live in the catalogues.
export const StoreAccountStepCode = Object.freeze([
  "start",
  "play_open_users",
  "play_invite_email",
  "play_grant_apps",
  "play_send_invite",
  "asc_open_users",
  "asc_add_app_manager",
  "asc_grant_access",
  "asc_send_invite",
  "asc_accept_invite",
  "asc_create_key",
  "check_connection",
] as const);

/** One store-account step code. */
export type StoreAccountStepCode = (typeof StoreAccountStepCode)[number];
