/**
 * Stackra file contract:
 * Purpose: `STORE_ACCOUNT_CONNECTION_KEYS`, the typed keys of StoreAccountConnection's own words in
 *          `assets/lang/<locale>/ui.json` (`ui::store_account_connection.*`): the store names and descriptions, the four
 *          states, the next-step lines, the buttons, the app, added, missing and claimed lines, and one sentence per
 *          step code (`steps.<code>`).
 * Boundary: internal: the web and native StoreAccountConnection import it by path; no entry exports it. Kept beside
 *           `UI_KEYS` until the two are folded together, so parallel builds never edit one shared file.
 * Runtime: isomorphic
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0403 (seven languages); STA-3666.
 */
import { keys } from "@stackra/i18n";

/** The typed keys of every word StoreAccountConnection shows by default. */
export const STORE_ACCOUNT_CONNECTION_KEYS = keys({
  ui: {
    store_account_connection: {
      _: [
        "app_store",
        "google_play",
        "app_store_description",
        "google_play_description",
        "not_connected",
        "invited",
        "verified",
        "revoked",
        "next_label",
        "steps_label",
        "next_verified",
        "next_revoked",
        "waiting",
        "platform_step",
        "done",
        "copy_email",
        "apps",
        "added",
        "added_on",
        "missing",
        "claimed",
        "start",
        "start_again",
        "mark_sent",
        "check",
        "disconnect",
      ],
      steps: [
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
      ],
    },
  },
});
