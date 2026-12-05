/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `.` entry of @stackra/ai-voice: the Arabic speech bake-off harness (`runBakeoff`,
 *          `summarizeBakeoff`, `renderBakeoffReport`, `wordErrorRate`, `foldTranscript`, the fixed `BAKEOFF_SAMPLES`
 *          and their dialect tags), until `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. Isomorphic: no audio library, no network of its own.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; ADR 0538 (decision 5); STA-3330.
 */
export { BAKEOFF_DIALECT_TAGS } from "#core/constants/bakeoff-dialect-tags.constant";
export { BAKEOFF_SAMPLES } from "#core/constants/bakeoff-samples.constant";
export { foldTranscript } from "#core/functions/fold-transcript.function";
export { renderBakeoffReport } from "#core/functions/render-bakeoff-report.function";
export { runBakeoff } from "#core/functions/run-bakeoff.function";
export { summarizeBakeoff } from "#core/functions/summarize-bakeoff.function";
export { wordErrorRate } from "#core/functions/word-error-rate.function";
export type { BakeoffDialect } from "#core/types/bakeoff-dialect.type";
export type { BakeoffResult } from "#core/types/bakeoff-result.type";
export type { BakeoffSample } from "#core/types/bakeoff-sample.type";
export type { BakeoffSummary } from "#core/types/bakeoff-summary.type";
export type { WordErrorScore } from "#core/types/word-error-score.type";
