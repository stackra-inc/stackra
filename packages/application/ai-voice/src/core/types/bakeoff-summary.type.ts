/**
 * Stackra file contract:
 * Purpose: `BakeoffSummary`, the bake-off's numbers per driver (the pooled error rate overall and per dialect, the
 *          median latencies, the failures) and the pick: the driver the numbers favour as the default provider.
 * Boundary: a type only; `summarizeBakeoff` builds it and `renderBakeoffReport` writes it out.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 5: the default comes from our own numbers); ADR 0305; STA-3330.
 */
import type { WordErrorScore } from "#core/types/word-error-score.type";

/** The bake-off's numbers and pick. */
export interface BakeoffSummary {
  /** One row per driver, best first. */
  readonly drivers: readonly {
    readonly driver: string;
    readonly overall: WordErrorScore;
    readonly dialects: Readonly<Partial<Record<string, WordErrorScore>>>;
    readonly medianFirstResultMs: number | undefined;
    readonly medianTotalMs: number | undefined;
    readonly failures: number;
  }[];
  /** The driver the numbers favour, or `undefined` when every driver failed. */
  readonly pick: string | undefined;
}
