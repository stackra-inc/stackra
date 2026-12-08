/**
 * Stackra file contract:
 * Purpose: `LanguageModelV4GenerateResult`, the answer of one `doGenerate` call of a v4 model.
 * Boundary: a type only, derived from `LanguageModelV4`.
 * Runtime: isomorphic
 * Governing contract: ADR 0156 (decision 2: provider drivers); STA-3635.
 */
import type { LanguageModelV4 } from "#core/types/language-model-v4.type";

/** The answer of one `doGenerate` call. */
export type LanguageModelV4GenerateResult = Awaited<ReturnType<LanguageModelV4["doGenerate"]>>;
