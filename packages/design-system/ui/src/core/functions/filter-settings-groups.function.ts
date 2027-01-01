/**
 * Stackra file contract:
 * Purpose: `filterSettingsGroups`, the groups of a SettingsPage whose sections match the settings search: a group stays
 *          with only its matching sections, or whole when its own label matches, and drops out when nothing in it
 *          matches. The helper an app calls with the text of the page's `search` slot.
 * Boundary: pure; the match is `normalizeSearchText`'s, which ignores case, accents and Arabic letter forms. An empty
 *           query returns the groups unchanged (the same array).
 * Runtime: isomorphic
 * Governing contract: ADR 0303 (decision 7); STA-3855 (search-settings field).
 */
import type { SettingsPageGroup } from "#contracts/types/settings-page-group.type";
import { normalizeSearchText } from "#core/functions/normalize-search-text.function";

/**
 * The groups and sections that match `query`.
 *
 * @example
 * filterSettingsGroups(groups, "domain"); // only the group holding "Custom domains", with that one section
 */
export function filterSettingsGroups(
  groups: readonly SettingsPageGroup[],
  query: string,
): readonly SettingsPageGroup[] {
  const needle = normalizeSearchText(query);
  if (needle === "") return groups;
  return groups.flatMap((group) => {
    if (group.label !== undefined && normalizeSearchText(group.label).includes(needle))
      return [group];
    const sections = group.sections.filter((section) =>
      normalizeSearchText(section.label).includes(needle),
    );
    return sections.length === 0 ? [] : [{ ...group, sections }];
  });
}
