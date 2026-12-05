/**
 * Stackra file contract:
 * Purpose: `V4GenerateResult`, what a model's `doGenerate` answers.
 * Boundary: a type only, derived from `V4Model` (itself from `ai`'s `LanguageModel`).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 29 and 30).
 */
import type { V4Model } from "#core/types/v4-model.type";

/** What `doGenerate` answers. */
export type V4GenerateResult = Awaited<ReturnType<V4Model["doGenerate"]>>;
