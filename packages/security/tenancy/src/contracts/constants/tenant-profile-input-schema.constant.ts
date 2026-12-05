/**
 * Stackra file contract:
 * Purpose: `TENANT_PROFILE_INPUT_SCHEMA`, the zod schema of the organisation profile's editable fields
 *          (`TenantProfileInput`): the name (1 to 200 characters, trimmed), the legal name (at most 200, may be
 *          empty), the default language (a valid BCP 47 tag, such as `ar-SA`; `ar_SA` is normalised to it) and the
 *          time zone (an IANA zone the runtime knows, such as `Asia/Riyadh`). A partial update is checked with
 *          `.partial()` of it: each field that is sent must hold.
 * Boundary: isomorphic data, no I/O. The language and zone checks use the runtime's own `Intl` (a tag `Intl` cannot
 *           canonicalise, a zone `Intl.DateTimeFormat` refuses), so no list of tags or zones is kept here. Each message
 *           is a `tenancy::forms.*` catalogue key (`TENANCY_FORM_MESSAGES`), shown in the active language;
 *           `OrganizationPage` shows the host's own words in their place when it gives them.
 * Runtime: isomorphic
 * Governing contract: STA-3298 (the profile form validates through a schema handle; review L7, L8); ADR 0055
 *                     (forms: zod validation).
 */
import { z } from "zod";

import { TENANCY_FORM_MESSAGES as M } from "#contracts/constants/tenancy-form-messages.constant";
import { normaliseLocaleTag } from "#contracts/functions/normalise-locale-tag.function";

/** The longest name or legal name the profile keeps. */
const MAX_NAME = 200;

/**
 * Whether `tag` is a BCP 47 language tag the runtime accepts.
 *
 * @param tag - the tag as typed, such as `ar-SA`.
 * @returns true when `Intl` can canonicalise it.
 */
function isLocale(tag: string): boolean {
  try {
    return Intl.getCanonicalLocales(tag).length === 1;
  } catch {
    // `Intl` throws a RangeError for a malformed tag.
    return false;
  }
}

/**
 * Whether `zone` is an IANA time zone the runtime knows.
 *
 * @param zone - the zone as typed, such as `Asia/Riyadh`.
 * @returns true when `Intl.DateTimeFormat` accepts it.
 */
function isTimeZone(zone: string): boolean {
  try {
    // The constructor throws for an unknown zone; a known one resolves to a non-empty name.
    return new Intl.DateTimeFormat("en", { timeZone: zone }).resolvedOptions().timeZone !== "";
  } catch {
    // An unknown zone is a RangeError.
    return false;
  }
}

/** The organisation profile's editable fields. */
export const TENANT_PROFILE_INPUT_SCHEMA = z.object({
  name: z.string().trim().min(1, M.nameRequired).max(MAX_NAME, M.tooLong),
  legalName: z.string().trim().max(MAX_NAME, M.tooLong),
  // Empty first, then the format, so the form can tell "required" from "not a language"; `ar_SA` is accepted as
  // `ar-SA`, so a tenant stored with the POSIX form can save.
  defaultLocale: z
    .string()
    .trim()
    .min(1, M.localeRequired)
    .transform(normaliseLocaleTag)
    .refine(isLocale, M.localeInvalid),
  timeZone: z.string().trim().min(1, M.timeZoneRequired).refine(isTimeZone, M.timeZoneInvalid),
});
