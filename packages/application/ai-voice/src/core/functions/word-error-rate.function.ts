/**
 * Stackra file contract:
 * Purpose: `wordErrorRate(reference, hypothesis)`, the word error rate of a transcript: the fewest word substitutions,
 *          deletions and insertions that turn the reference into it (a word-level edit distance), over the reference's
 *          word count, after both are folded by `foldTranscript`.
 * Boundary: pure; quadratic in the word counts, which is fine for sentences. An empty reference heard as empty is 0; an
 *           empty reference heard as words counts each as an insertion over one word.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 5); STA-3330.
 */
import { foldTranscript } from "#core/functions/fold-transcript.function";
import type { WordErrorScore } from "#core/types/word-error-score.type";

/** The words of a folded text. */
const wordsOf = (text: string): readonly string[] =>
  foldTranscript(text)
    .split(" ")
    .filter((word) => word !== "");

/** One cell of the edit table: its cost and how it was reached. */
interface Cell {
  readonly cost: number;
  readonly substitutions: number;
  readonly deletions: number;
  readonly insertions: number;
}

/** The cheaper of two cells. */
const cheaper = (a: Cell, b: Cell): Cell => (b.cost < a.cost ? b : a);

/**
 * The transcript's word errors.
 *
 * @param reference - what was said.
 * @param hypothesis - what the recogniser heard.
 * @returns the counts and the rate.
 * @example
 * wordErrorRate("a b c d", "a x c").rate; // 0.5
 */
export function wordErrorRate(reference: string, hypothesis: string): WordErrorScore {
  const said = wordsOf(reference);
  const heard = wordsOf(hypothesis);
  const start: Cell = { cost: 0, substitutions: 0, deletions: 0, insertions: 0 };
  // `row[j]` is the best way to turn the first `i` reference words into the first `j` heard words.
  let row: Cell[] = heard.map((_, at) => ({ ...start, cost: at + 1, insertions: at + 1 }));
  row.unshift(start);
  for (const [i, word] of said.entries()) {
    const next: Cell[] = [{ ...start, cost: i + 1, deletions: i + 1 }];
    for (const [j, guess] of heard.entries()) {
      const diagonal = row[j] ?? start;
      const above = row[j + 1] ?? start;
      const left = next[j] ?? start;
      const match =
        word === guess
          ? diagonal
          : { ...diagonal, cost: diagonal.cost + 1, substitutions: diagonal.substitutions + 1 };
      const deletion = { ...above, cost: above.cost + 1, deletions: above.deletions + 1 };
      const insertion = { ...left, cost: left.cost + 1, insertions: left.insertions + 1 };
      next.push(cheaper(cheaper(match, deletion), insertion));
    }
    row = next;
  }
  const best = row.at(-1) ?? start;
  return {
    rate: best.cost / Math.max(1, said.length),
    substitutions: best.substitutions,
    deletions: best.deletions,
    insertions: best.insertions,
    words: said.length,
  };
}
