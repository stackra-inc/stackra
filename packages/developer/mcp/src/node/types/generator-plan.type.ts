/**
 * Stackra file contract:
 * Purpose: `GeneratorPlan`, what one kind's planner answers before anything is written: the files to create or keep and
 *          the notes on what the member still needs, or the refusal that stops the call.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3294 question 7.
 */
import type { GeneratedFile } from "#node/types/generated-file.type";
import type { GeneratorRefusal } from "#node/types/generator-refusal.type";

/** A planner's answer. */
export type GeneratorPlan =
  | { readonly files: readonly GeneratedFile[]; readonly notes: readonly string[] }
  | { readonly refusal: GeneratorRefusal };
