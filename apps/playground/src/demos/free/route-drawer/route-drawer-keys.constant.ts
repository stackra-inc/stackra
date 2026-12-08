/**
 * Stackra file contract:
 * Purpose: `ROUTE_DRAWER_KEYS`, the typed keys of the web Route drawer demos' words in
 *          `assets/lang/<locale>/route_drawer.json`.
 * Boundary: keys only; the words live in the catalogues. A stand-in for the `#stackra/i18n` keys gen writes (STA-339).
 * Runtime: browser
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0305 (catalogue layout).
 */
import { keys } from "@stackra/i18n";

/** The route_drawer namespace's keys. */
export const ROUTE_DRAWER_KEYS = keys({
  route_drawer: [
    "open_invoice",
    "invoice_title",
    "invoice_subtitle",
    "customer_name",
    "amount",
    "status_draft",
    "customer_label",
    "amount_label",
    "save",
    "step_label",
    "step_details",
    "step_lines",
    "step_review",
    "steps",
    "next",
    "finish",
    "address_now",
    "route_hint",
    "open_order",
    "order_title",
    "order_body",
    "open_customer",
    "customer_body",
    "open_address",
    "address_title",
    "address_body",
    "open_note",
    "note_title",
    "note_body",
    "note_label",
    "open_email",
    "email_title",
    "subject_label",
    "subject_default",
    "preview_label",
    "preview_from",
  ],
});
