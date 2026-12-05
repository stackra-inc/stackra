/**
 * Stackra file contract:
 * Purpose: `V4CallOptions`, the options of one model call.
 * Boundary: a type only, derived from `V4Model` (itself from `ai`'s `LanguageModel`).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 29 and 30).
 */
import type { V4Model } from "#core/types/v4-model.type";

/** The options of one model call. */
export type V4CallOptions = Parameters<V4Model["doGenerate"]>[0];
