/**
 * Stackra file contract:
 * Purpose: `V4StreamResult`, what a model's `doStream` answers.
 * Boundary: a type only, derived from `V4Model` (itself from `ai`'s `LanguageModel`).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 29 and 30).
 */
import type { V4Model } from "#core/types/v4-model.type";

/** What `doStream` answers. */
export type V4StreamResult = Awaited<ReturnType<V4Model["doStream"]>>;
