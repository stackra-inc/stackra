/**
 * Stackra file contract:
 * Purpose: `TENANCY_FORM_MESSAGES`, the messages the tenancy form schemas (`TenantInviteInput`, `TenantProfileInput`)
 *          give a refused field, as `tenancy::forms.*` catalogue keys: the kit pages show them in the active language
 *          (`assets/lang/<locale>/tenancy.json`, English and Arabic) when the host gives no words of its own, so an
 *          Arabic screen never shows English (STA-3298, review L7).
 * Boundary: keys only; the words live in the catalogues. A server or another caller that shows a message as written
 *           sees the key, so a kit page translates before it shows one.
 * Runtime: isomorphic
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); STA-3298.
 */

/** The `tenancy::forms.*` key of each fault. */
export const TENANCY_FORM_MESSAGES = Object.freeze({
  emailRequired: "tenancy::forms.email_required",
  emailInvalid: "tenancy::forms.email_invalid",
  roleRequired: "tenancy::forms.role_required",
  roleTooLong: "tenancy::forms.role_too_long",
  nameRequired: "tenancy::forms.name_required",
  tooLong: "tenancy::forms.too_long",
  localeRequired: "tenancy::forms.locale_required",
  localeInvalid: "tenancy::forms.locale_invalid",
  timeZoneRequired: "tenancy::forms.time_zone_required",
  timeZoneInvalid: "tenancy::forms.time_zone_invalid",
});
