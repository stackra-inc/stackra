/**
 * Stackra file contract:
 * Purpose: `settingsSectionHrefOf`, the link a SettingsPage section's entry carries: `#<id>` in `hash` routing (the
 *          id escaped as a URL fragment) and the section's own `href` in `route` routing.
 * Boundary: pure. A `route` section with no `href` has no link (undefined); the page then changes it by press only.
 * Runtime: isomorphic
 * Governing contract: ADR 0303 (decision 5: router-free links); STA-3855 (deep-linkable sections).
 */
import type { SettingsPageRouting } from "#contracts/enums/settings-page-routing.enum";
import type { SettingsPageSection } from "#contracts/types/settings-page-section.type";

/**
 * The link of one section.
 *
 * @example
 * settingsSectionHrefOf({ id: "custom-domains", label: "Custom domains" }, "hash"); // "#custom-domains"
 */
export function settingsSectionHrefOf(
  section: SettingsPageSection,
  routing: SettingsPageRouting,
): string | undefined {
  return routing === "hash" ? `#${encodeURIComponent(section.id)}` : section.href;
}
