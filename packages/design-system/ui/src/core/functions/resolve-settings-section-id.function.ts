/**
 * Stackra file contract:
 * Purpose: `resolveSettingsSectionId`, the section a SettingsPage shows: the first of the asked id, the default id and
 *          the first enabled section that names a real, enabled section.
 * Boundary: pure. It returns undefined only for a page with no enabled section at all, which draws an empty content
 *           area rather than throwing.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3855.
 */
import type { SettingsPageGroup } from "#contracts/types/settings-page-group.type";
import { settingsSectionsOf } from "#core/functions/settings-sections-of.function";

/**
 * The id of the section to show.
 *
 * @param groups - the page's groups
 * @param candidates - ids in order of preference (the current id, then the default); undefined entries are skipped
 * @example
 * resolveSettingsSectionId(groups, ["gone", "general"]); // "general"
 */
export function resolveSettingsSectionId(
  groups: readonly SettingsPageGroup[],
  candidates: readonly (string | undefined)[],
): string | undefined {
  const enabled = settingsSectionsOf(groups).filter((section) => section.isDisabled !== true);
  for (const id of candidates) {
    if (id !== undefined && enabled.some((section) => section.id === id)) return id;
  }
  return enabled[0]?.id;
}
