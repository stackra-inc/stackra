/**
 * Stackra file contract:
 * Purpose: `LanguageModelV4CallOptions`, the options of one `doGenerate` or `doStream` call of a v4 model.
 * Boundary: a type only, derived from `LanguageModelV4`.
 * Runtime: isomorphic
 * Governing contract: ADR 0156 (decision 2: provider drivers); STA-3635.
 */
import type { LanguageModelV4 } from "#core/types/language-model-v4.type";

/** The options of one `doGenerate` or `doStream` call. */
export type LanguageModelV4CallOptions = Parameters<LanguageModelV4["doStream"]>[0];
