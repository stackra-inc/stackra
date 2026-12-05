/**
 * Stackra file contract:
 * Purpose: `GeneratorField`, one field a generator writes into a model or an input shape: its camelCase name, its type,
 *          the longest length of a string, whether it may be left out and its one-line doc comment.
 * Boundary: type only; derived from the model generator's checked input.
 * Runtime: node
 * Governing contract: STA-3294 question 7.
 */
import type { GeneratorInput } from "#node/types/generator-input.type";

/** One field of a generated model or shape. */
export type GeneratorField = NonNullable<GeneratorInput<"model">["fields"]>[number];
