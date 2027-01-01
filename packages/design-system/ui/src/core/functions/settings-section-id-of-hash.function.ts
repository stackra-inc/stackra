/**
 * Stackra file contract:
 * Purpose: `settingsSectionIdOfHash`, the SettingsPage section a URL fragment names (`#email` is the `email` section),
 *          so a shared link, a reload or the back button opens the section it points at.
 * Boundary: pure. It returns undefined for an empty fragment, a malformed escape, an unknown id or a disabled section,
 *           so a stale or hand-typed link falls back to the page's default section instead of an empty page.
 * Runtime: isomorphic
 * Governing contract: ADR 0303 (decision 5); STA-3855 (deep-linkable sections, back button).
 */
import type { SettingsPageGroup } from "#contracts/types/settings-page-group.type";
import { settingsSectionsOf } from "#core/functions/settings-sections-of.function";

/** Decodes a fragment, or returns undefined when its escapes are malformed (`#%E0%A4%A`). */
function decoded(fragment: string): string | undefined {
  try {
    return decodeURIComponent(fragment);
  } catch {
    return undefined;
  }
}

/**
 * The id of the enabled section `hash` names, if any.
 *
 * @param hash - `location.hash`, with or without its leading `#`
 * @param groups - the page's groups
 * @example
 * settingsSectionIdOfHash("#email", groups); // "email"
 */
export function settingsSectionIdOfHash(
  hash: string,
  groups: readonly SettingsPageGroup[],
): string | undefined {
  const id = decoded(hash.startsWith("#") ? hash.slice(1) : hash);
  if (id === undefined || id === "") return undefined;
  const section = settingsSectionsOf(groups).find((candidate) => candidate.id === id);
  return section === undefined || section.isDisabled === true ? undefined : section.id;
}
