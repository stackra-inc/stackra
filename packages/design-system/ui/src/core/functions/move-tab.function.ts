/**
 * Stackra file contract:
 * Purpose: `moveTab(layout, move)`, the app's tab layout (each host's tab ids, in order) after a `TabMove`: the tab
 *          leaves every host and joins `move.to` at `move.index`, or last when the move has no index.
 * Boundary: pure; returns a new record and leaves the given one alone. An index past either end is clamped, and a host
 *           missing from the layout starts empty.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3811.
 */
import type { TabMove } from "#contracts/types/tab-move.type";

/**
 * The layout after `move`.
 *
 * @example
 * moveTab({ main: ["a", "b"], dock: ["c"] }, { tabId: "b", from: "main", to: "dock", index: 0 });
 * // { main: ["a"], dock: ["b", "c"] }
 */
export function moveTab(
  layout: Readonly<Record<string, readonly string[]>>,
  move: TabMove,
): Readonly<Record<string, readonly string[]>> {
  const without = Object.fromEntries(
    Object.entries(layout).map(([host, ids]) => [host, ids.filter((id) => id !== move.tabId)]),
  );
  const target = without[move.to] ?? [];
  const at = Math.min(Math.max(move.index ?? target.length, 0), target.length);
  return { ...without, [move.to]: [...target.slice(0, at), move.tabId, ...target.slice(at)] };
}
