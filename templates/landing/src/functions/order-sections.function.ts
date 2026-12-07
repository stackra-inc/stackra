/**
 * Stackra file contract:
 * Purpose: `orderSections(sections)`, the home page sections in the order they are drawn: by `order` (none sorts
 *          last), then by key, keeping only the first section of a key another already took.
 * Boundary: pure; never mutates its input.
 * Runtime: browser
 * Governing contract: ADR 0436 (decision 2); ADR 0440 (decision 4).
 */
import type { LandingSection } from "#src/types/landing-section.type";

/**
 * The sections, ordered, without duplicate keys.
 *
 * @example
 * orderSections([{ key: "b", order: 2, element: null }, { key: "a", order: 1, element: null }]).map((s) => s.key); // ["a", "b"]
 */
export function orderSections(sections: readonly LandingSection[]): readonly LandingSection[] {
  const seen = new Set<string>();
  const unique = sections.filter((section) => {
    if (seen.has(section.key)) return false;
    seen.add(section.key);
    return true;
  });
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts a copy built here; toSorted is ES2023 and the lib is ES2022
  return [...unique].sort(
    (left, right) =>
      (left.order ?? Number.POSITIVE_INFINITY) - (right.order ?? Number.POSITIVE_INFINITY) ||
      left.key.localeCompare(right.key),
  );
}
