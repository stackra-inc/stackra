/**
 * Stackra file contract:
 * Purpose: `TENANCY_ENGLISH`, this package's English catalogue (`assets/lang/en/tenancy.json`) as the `tenancy`
 *          namespace: what the kit pages translate a `tenancy::forms.*` message from when no `I18nProvider` above them
 *          holds the `tenancy` namespace (STA-3298, review L7).
 * Boundary: internal; read from the shipped catalogue file itself, so the English words live once, in the catalogue.
 *           An app's provider with the Arabic catalogue answers in Arabic first.
 * Runtime: browser
 * Governing contract: ADR 0080; ADR 0231 (`<module>::<path>`); STA-3298.
 */
import english from "../../../assets/lang/en/tenancy.json";

/** The English `tenancy` catalogue, keyed by its namespace. */
export const TENANCY_ENGLISH = Object.freeze({ tenancy: english });
