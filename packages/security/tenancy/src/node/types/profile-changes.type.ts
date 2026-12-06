/**
 * Stackra file contract:
 * Purpose: `ProfileChanges`, the editable fields of a tenant's profile that `ProfileService.change` writes: the name,
 *          the registered name, the two logos, the starting locale and the time zone.
 * Boundary: a type only, in the model's column terms (`logoLight`, `logoDark`). Each field is optional; a null clears
 *           an optional one. `handle` and `market` are not here: they are fixed at sign-up. The driver validates each
 *           value before it builds one.
 * Runtime: node
 * Governing contract: ADR 0541 (second slice); ADR 0260 (client ports).
 */

/** The fields a profile change may set. */
export interface ProfileChanges {
  /** The name people see, trimmed. */
  readonly name?: string;
  /** The registered name, or null to clear it. */
  readonly legalName?: string | null;
  /** The light logo's URL, or null to clear it. */
  readonly logoLight?: string | null;
  /** The dark logo's URL, or null to clear it. */
  readonly logoDark?: string | null;
  /** The canonical BCP 47 starting locale. */
  readonly defaultLocale?: string;
  /** The IANA time zone. */
  readonly timeZone?: string;
}
