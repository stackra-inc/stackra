/**
 * Stackra file contract:
 * Purpose: `clarifiedBefore(history, since)`, whether the last dated `→ Clarified` line of a Status history is before
 *          a day, so a spec approved under older rules keeps them.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: STA-1945 (FR-26 to FR-30); STA-2941 (ported from Figentra Flow 0.11.0).
 */

/**
 * True when that line's day is before `since`; false when no such line is dated, so an undated spec gets every check.
 *
 * @param history - the `## Status history` text.
 * @param since - a `YYYY-MM-DD` day.
 * @example
 * clarifiedBefore("- 2026-11-01 → Clarified", "2026-11-03"); // true
 */
export function clarifiedBefore(history: string, since: string): boolean {
  const day = [...history.matchAll(/^\s*[-*]\s*(\d{4}-\d{2}-\d{2})\b[^\n]*→\s*Clarified\b/gim)].at(
    -1,
  )?.[1];
  return day !== undefined && day < since;
}
