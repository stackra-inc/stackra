/**
 * Stackra file contract:
 * Purpose: `loweredErrorBaseline(counts, baseline?)`, the baseline `stackra error-ratchet --write` writes: each entry
 *          lowered to the sites found now and entries at zero dropped. It never raises an entry or adds a member, so a
 *          new site still fails; with no baseline yet it seeds one from the counts (the first run only).
 * Boundary: pure; members and rules come out sorted, so the written file diffs cleanly.
 * Runtime: node
 * Governing contract: ADR 0232 (enforcement amendment of 2026-12-09); STA-3950.
 */
import { ERROR_RATCHET_RULES } from "#node/error-ratchet/constants/error-ratchet-rules.constant";
import type { ErrorRatchetCounts } from "#node/error-ratchet/types/error-ratchet-counts.type";
import { sorted } from "#node/functions/sorted.function";

/**
 * The lowered (or seeded) baseline.
 *
 * @param counts - the sites found now.
 * @param baseline - the committed baseline; `undefined` seeds one from `counts`.
 * @returns rule name to member directory to the new allowed count, in rule order then sorted by member.
 * @example
 * loweredErrorBaseline({ "no-raw-throw": { a: 1, b: 4 } }, { "no-raw-throw": { a: 2, b: 3 } });
 * // { "no-raw-throw": { a: 1, b: 3 }, "no-silent-catch": {} }
 */
export function loweredErrorBaseline(
  counts: ErrorRatchetCounts,
  baseline?: ErrorRatchetCounts,
): ErrorRatchetCounts {
  return Object.fromEntries(
    ERROR_RATCHET_RULES.map((rule) => {
      const found = counts[rule.name] ?? {};
      const source = baseline === undefined ? found : (baseline[rule.name] ?? {});
      const entries = sorted(Object.keys(source))
        .map((dir) => [dir, Math.min(found[dir] ?? 0, source[dir] ?? 0)] as const)
        .filter(([, count]) => count > 0);
      return [rule.name, Object.fromEntries(entries)];
    }),
  );
}
