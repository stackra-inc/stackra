/**
 * Stackra file contract:
 * Purpose: `groupNavEntries(entries)`, the navigation links in the order the console draws them: ungrouped links
 *          first, then the groups in the order their first link was registered; inside each, by `order` (no order
 *          last) and then by label. A path registered twice keeps its first link.
 * Boundary: pure; never drops a distinct path.
 * Runtime: browser
 * Governing contract: ADR 0436 (amendment of 2026-12-04, decision 3); ADR 0164.
 */
import type { NavEntry } from "#src/types/nav-entry.type";

/** The sort key of a link: its order, an unordered link last. */
const rank = (entry: NavEntry): number => entry.order ?? Number.POSITIVE_INFINITY;

/**
 * The links by group, ordered.
 *
 * @example
 * groupNavEntries([{ label: "Notes", path: "/notes" }]); // [{ group: undefined, links: [{ label: "Notes", … }] }]
 */
export function groupNavEntries(
  entries: readonly NavEntry[],
): { readonly group: string | undefined; readonly links: readonly NavEntry[] }[] {
  const seen = new Set<string>();
  const groups = new Map<string | undefined, NavEntry[]>([[undefined, []]]);
  for (const entry of entries) {
    if (seen.has(entry.path)) continue;
    seen.add(entry.path);
    groups.set(entry.group, [...(groups.get(entry.group) ?? []), entry]);
  }
  return [...groups.entries()]
    .filter(([, links]) => links.length > 0)
    .map(([group, links]) => ({
      group,
      // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here; toSorted is ES2023 and the base lib is ES2022
      links: links.sort((a, b) => rank(a) - rank(b) || a.label.localeCompare(b.label)),
    }));
}
