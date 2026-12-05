/**
 * Stackra file contract:
 * Purpose: `V4StreamPart`, one part of a model stream.
 * Boundary: a type only, derived from `V4Model` (itself from `ai`'s `LanguageModel`).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 29 and 30).
 */
import type { V4StreamResult } from "#core/types/v4-stream-result.type";

/** One part of a model stream. */
export type V4StreamPart =
  V4StreamResult["stream"] extends ReadableStream<infer Part> ? Part : never;
