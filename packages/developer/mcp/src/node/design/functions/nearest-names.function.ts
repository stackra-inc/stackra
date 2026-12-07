/**
 * Stackra file contract:
 * Purpose: `nearestNames(query, candidates, count?, maxScore?)`, the candidates nearest to a name by spelling: the edit
 *          distance of the squashed forms, 3 less when one contains the other, so an unknown component or icon name is
 *          answered with what the agent most likely meant.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: STA-3660.
 */
import { editDistance } from "#node/design/functions/edit-distance.function";
import { squashName } from "#node/design/functions/squash-name.function";

/**
 * The `count` nearest candidates, no further than `maxScore`.
 *
 * @param query - the name asked for.
 * @param candidates - the names that exist.
 * @param count - how many to return; 5 by default.
 * @param maxScore - the furthest score kept; no limit by default.
 * @example
 * nearestNames("buton", ["Button", "Badge"]); // ["Button", "Badge"]
 */
export function nearestNames(
  query: string,
  candidates: readonly string[],
  count = 5,
  maxScore = Number.POSITIVE_INFINITY,
): string[] {
  const wanted = squashName(query);
  return candidates
    .map((candidate) => {
      const key = squashName(candidate);
      const contains = key.includes(wanted) || wanted.includes(key);
      return { candidate, score: editDistance(wanted, key) - (contains ? 3 : 0) };
    })
    .filter((entry) => entry.score <= maxScore)
    .toSorted(
      (a, b) =>
        a.score - b.score ||
        a.candidate.length - b.candidate.length ||
        a.candidate.localeCompare(b.candidate),
    )
    .slice(0, count)
    .map((entry) => entry.candidate);
}
