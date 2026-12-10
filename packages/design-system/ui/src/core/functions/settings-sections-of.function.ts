/**
 * Stackra file contract:
 * Purpose: `settingsSectionsOf`, every section of a SettingsPage's groups in menu order, one flat list: what the
 *          narrow-width section picker lists and what the current-section lookups search.
 * Boundary: pure; it keeps disabled sections (the picker shows them refused) and copies nothing.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3855.
 */
import type { SettingsPageGroup } from "#contracts/types/settings-page-group.type";
import type { SettingsPageSection } from "#contracts/types/settings-page-section.type";

/**
 * The sections of `groups`, in menu order.
 *
 * @example
 * settingsSectionsOf([{ id: "p", sections: [{ id: "general", label: "General" }] }]); // [{ id: "general", … }]
 */
export function settingsSectionsOf(
  groups: readonly SettingsPageGroup[],
): readonly SettingsPageSection[] {
  return groups.flatMap((group) => group.sections);
}
