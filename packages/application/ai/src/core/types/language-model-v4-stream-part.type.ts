/**
 * Stackra file contract:
 * Purpose: `LanguageModelV4StreamPart`, one part of a v4 model's `doStream` answer.
 * Boundary: a type only, derived from `LanguageModelV4`.
 * Runtime: isomorphic
 * Governing contract: ADR 0156 (decision 2: provider drivers); STA-3635.
 */
import type { LanguageModelV4 } from "#core/types/language-model-v4.type";

/** One part of a `doStream` answer. */
export type LanguageModelV4StreamPart =
  Awaited<ReturnType<LanguageModelV4["doStream"]>>["stream"] extends ReadableStream<infer Part>
    ? Part
    : never;
