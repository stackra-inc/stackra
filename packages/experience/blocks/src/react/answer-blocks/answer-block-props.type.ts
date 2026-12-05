/**
 * Stackra file contract:
 * Purpose: `AnswerBlockProps<K>`, the props a web answer block gets for the catalogue key `K`: the parsed props of its
 *          `ANSWER_CATALOGUE` schema (the document renderer has already checked and localised them).
 * Boundary: a type only, inferred from the schema, so a renderer and its schema never drift.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21 and 22); ADR 0110 (decision 6).
 */
import type { ANSWER_CATALOGUE } from "@stackra/ai/contracts";
import type { z } from "zod";

/** The props of the answer block `K`. */
export type AnswerBlockProps<K extends keyof typeof ANSWER_CATALOGUE> = z.infer<
  (typeof ANSWER_CATALOGUE)[K]
>;
