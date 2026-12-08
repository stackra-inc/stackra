/**
 * Stackra file contract:
 * Purpose: `orderKinds`: item kinds in tab order: BROWSE_KINDS first, in its order, then any other kind by name, each
 *          once.
 * Boundary: pure.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 11); STA-3774.
 */
import { BROWSE_KINDS } from "#src/constants/browse-kinds.constant";

/** A kind's place: its index in BROWSE_KINDS, or after all of them. */
const rank = (kind: string): number => {
  const index = BROWSE_KINDS.findIndex(([name]) => name === kind);
  return index === -1 ? BROWSE_KINDS.length : index;
};

/**
 * Kinds in tab order.
 *
 * @example
 * orderKinds(["skill", "widget", "package", "skill"]); // ["package", "skill", "widget"]
 */
export function orderKinds(kinds: Iterable<string>): string[] {
  const ordered = [...new Set(kinds)];
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts a copy built here; toSorted is ES2023 and the base lib is ES2022
  ordered.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  return ordered;
}
