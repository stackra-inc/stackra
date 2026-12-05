/**
 * Stackra file contract:
 * Purpose: `useTenancyText()`, the kit pages' translator of this package's `tenancy::` catalogue keys: the app's
 *          `I18nProvider` catalogues when they hold the `tenancy` namespace (Arabic included), else the shipped English
 *          (`TENANCY_ENGLISH`), through `@stackra/ui`'s `useCatalogueText` (STA-3298, review L7).
 * Boundary: a hook; translates keys only, takes no host words.
 * Runtime: browser
 * Governing contract: ADR 0080; ADR 0231; STA-3298.
 */
import { useCatalogueText } from "@stackra/ui/react";

import { TENANCY_ENGLISH } from "#react/constants/tenancy-english.constant";

/**
 * A translator of `tenancy::` keys.
 *
 * @returns `t(key)`, the key's words in the active language.
 * @example
 * const t = useTenancyText();
 * t("tenancy::forms.email_required"); // "Enter an email address"
 */
export function useTenancyText(): (key: string) => string {
  const t = useCatalogueText(TENANCY_ENGLISH);
  // The keys come from the schemas' messages, checked against the catalogue by the tests, not typed keys.
  return (key) => t(key as Parameters<typeof t>[0]);
}
