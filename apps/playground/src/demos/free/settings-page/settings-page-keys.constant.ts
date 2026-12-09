/**
 * Stackra file contract:
 * Purpose: `SETTINGS_PAGE_KEYS`, the typed keys of the web SettingsPage demos' words in
 *          `assets/lang/<locale>/settings_page.json`: the fictional project, the menu's groups and sections, the header
 *          and footer words and the General section's form.
 * Boundary: keys only; the words live in the catalogues. A stand-in for the `#stackra/i18n` keys gen writes (STA-339).
 * Runtime: browser
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0305 (catalogue layout); STA-3855.
 */
import { keys } from "@stackra/i18n";

/** The settings_page namespace's keys. */
export const SETTINGS_PAGE_KEYS = keys({
  settings_page: [
    "project_switcher",
    "project_harbour",
    "project_lumen",
    "search",
    "projects",
    "settings",
    "history",
    "closed",
    "reopen",
    "footer",
    "group_project",
    "group_delivery",
    "group_sharing",
    "group_danger",
    "general",
    "mode_rules",
    "app_configuration",
    "connections",
    "custom_domains",
    "email",
    "payments",
    "ai",
    "preview_shares",
    "gallery_listing",
    "archive",
    "delete",
    "general_description",
    "project_name",
    "section_description",
    "placeholder",
    "danger_note",
    "no_match",
  ],
});
