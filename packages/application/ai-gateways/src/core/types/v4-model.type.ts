/**
 * Stackra file contract:
 * Purpose: `V4Model`, the AI SDK language model a gateway serves (specification v4); its call shapes are derived from
 *          it in their own files.
 * Boundary: types only, derived from `ai`'s `LanguageModel`, so the package needs no `@ai-sdk/provider` dependency of
 *           its own and follows the catalogued `ai` version.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 29 and 30); ADR 0155 (AI SDK core is the only model library).
 */
import type { LanguageModel } from "ai";

/** A specification-v4 language model. */
export type V4Model = Extract<
  Exclude<LanguageModel, string>,
  { readonly specificationVersion: "v4" }
>;
