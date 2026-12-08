/**
 * Stackra file contract:
 * Purpose: `SuccessLink`, a link from a finished step to one record it made, such as the new invoice.
 * Boundary: a type only; `href` is an app path the nearest router follows, or an absolute URL.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rule 12: one declaration per file); STA-3747 (plan S4, owner approval 2026-12-08).
 */

/** A link to a record a finished step made. */
export interface SuccessLink {
  /** The link's words, such as the record's name. */
  readonly label: string;
  /** Where it goes: an app path (`/invoices/inv_1`) for the router, or an absolute URL. */
  readonly href: string;
}
