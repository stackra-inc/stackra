/**
 * Stackra file contract:
 * Purpose: `orderLinks(links)`, the header links in the order they are drawn: by `order` (none sorts last), then by
 *          label, keeping only the first link to an `href` another already took.
 * Boundary: pure; never mutates its input.
 * Runtime: browser
 * Governing contract: ADR 0436 (decision 2).
 */
import type { LandingLink } from "#src/types/landing-link.type";

/**
 * The links, ordered, without duplicate targets.
 *
 * @example
 * orderLinks([{ label: "B", href: "/b" }, { label: "A", href: "/a", order: 1 }]).map((l) => l.label); // ["A", "B"]
 */
export function orderLinks(links: readonly LandingLink[]): readonly LandingLink[] {
  const seen = new Set<string>();
  const unique = links.filter((link) => {
    if (seen.has(link.href)) return false;
    seen.add(link.href);
    return true;
  });
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts a copy built here; toSorted is ES2023 and the lib is ES2022
  return [...unique].sort(
    (left, right) =>
      (left.order ?? Number.POSITIVE_INFINITY) - (right.order ?? Number.POSITIVE_INFINITY) ||
      left.label.localeCompare(right.label),
  );
}
