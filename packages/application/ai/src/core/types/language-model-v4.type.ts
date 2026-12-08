/**
 * Stackra file contract:
 * Purpose: `LanguageModelV4`, the AI SDK language model object of specification v4 that a provider driver of
 *          this package answers, derived from `ai`'s own `LanguageModel` union so the package needs no direct
 *          `@ai-sdk/provider` dependency.
 * Boundary: a type only. It follows the `ai` version the catalog pins: a new specification version shows up as a type
 *           error, not at run time.
 * Runtime: isomorphic
 * Governing contract: ADR 0156 (decision 2: provider drivers); STA-3635.
 */
import type { LanguageModel } from "ai";

/** A language model object of the v4 specification. */
export type LanguageModelV4 = Extract<
  Exclude<LanguageModel, string>,
  { readonly specificationVersion: "v4" }
>;
