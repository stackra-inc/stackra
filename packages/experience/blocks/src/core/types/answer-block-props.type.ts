/**
 * Stackra file contract:
 * Purpose: `AnswerBlockProps<K>`, the checked props of the answer block `K` (`answer.kpi`…), inferred from its zod
 *          schema in the catalogue v1 of `@stackra/ai/contracts`.
 * Boundary: a type only; the web and native answer block components and the shared helpers in `#core` take it, so a
 *           schema change reaches every renderer at compile time.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 21 and its amendment: the catalogue's schemas live in `@stackra/ai/contracts`);
 *                     ADR 0305 (rules 10 and 12: one declaration per file).
 */
import type { ANSWER_CATALOGUE } from "@stackra/ai/contracts";
import type { z } from "zod";

/** The props of one answer block. */
export type AnswerBlockProps<K extends keyof typeof ANSWER_CATALOGUE> = z.infer<
  (typeof ANSWER_CATALOGUE)[K]
>;
