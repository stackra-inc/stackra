/**
 * Stackra file contract:
 * Purpose: `summarizeBakeoff(results)`, the bake-off's numbers per driver: the error rate pooled over all its clips
 *          and per dialect (the sum of errors over the sum of words, so long clips weigh more), the median time to the
 *          first result and to the end, and the failures; and the pick, the driver with the lowest overall rate, where
 *          a rate within half a point of the best goes to the faster median.
 * Boundary: pure. A driver that failed on every clip is never picked; a failed clip counts as a failure, not as words.
 *           The pick is the numbers' answer only: the owner chooses the default provider from the report.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 5: the default comes from our own numbers); STA-3330.
 */
import type { BakeoffResult } from "#core/types/bakeoff-result.type";
import type { BakeoffSummary } from "#core/types/bakeoff-summary.type";
import type { WordErrorScore } from "#core/types/word-error-score.type";

/** Half a percentage point: rates this close count as a tie. */
const TIE = 0.005;

/** The scores pooled into one. */
const pool = (scores: readonly WordErrorScore[]): WordErrorScore => {
  const sum = (key: "substitutions" | "deletions" | "insertions" | "words") =>
    scores.reduce((total, score) => total + score[key], 0);
  const words = sum("words");
  const errors = sum("substitutions") + sum("deletions") + sum("insertions");
  return {
    rate: errors / Math.max(1, words),
    substitutions: sum("substitutions"),
    deletions: sum("deletions"),
    insertions: sum("insertions"),
    words,
  };
};

/** The median of the numbers, or `undefined` for none. */
const median = (values: readonly number[]): number | undefined => {
  if (values.length === 0) return undefined;
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[middle]
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
};

/**
 * The bake-off's numbers and pick.
 *
 * @param results - every driver's result on every clip.
 * @returns one row per driver, best first, and the pick.
 * @example
 * summarizeBakeoff(results).pick; // "elevenlabs"
 */
export function summarizeBakeoff(results: readonly BakeoffResult[]): BakeoffSummary {
  const names = [...new Set(results.map((result) => result.driver))];
  const rows = names.map((driver) => {
    const own = results.filter((result) => result.driver === driver);
    const scored = own.filter((result) => result.score !== undefined);
    const dialects = [...new Set(scored.map((result) => result.dialect))];
    return {
      driver,
      overall: pool(scored.map((result) => result.score as WordErrorScore)),
      dialects: Object.fromEntries(
        dialects.map((dialect) => [
          dialect,
          pool(
            scored
              .filter((result) => result.dialect === dialect)
              .map((result) => result.score as WordErrorScore),
          ),
        ]),
      ),
      medianFirstResultMs: median(scored.flatMap((result) => result.firstResultMs ?? [])),
      medianTotalMs: median(scored.flatMap((result) => result.totalMs ?? [])),
      failures: own.length - scored.length,
      scoredClips: scored.length,
    };
  });
  const ranked = rows
    .filter((row) => row.scoredClips > 0)
    .toSorted((a, b) =>
      Math.abs(a.overall.rate - b.overall.rate) <= TIE
        ? (a.medianTotalMs ?? Infinity) - (b.medianTotalMs ?? Infinity)
        : a.overall.rate - b.overall.rate,
    );
  const unscored = rows.filter((row) => row.scoredClips === 0);
  return {
    drivers: [...ranked, ...unscored].map(({ scoredClips: _scored, ...row }) => row),
    pick: ranked[0]?.driver,
  };
}
