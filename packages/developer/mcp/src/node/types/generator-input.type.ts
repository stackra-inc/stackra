/**
 * Stackra file contract:
 * Purpose: `GeneratorInput<K>`, the checked input of the generator of kind `K`, as `GENERATOR_INPUTS` parses it.
 * Boundary: type only; derived from the zod schema, so the tool's JSON Schema, the CLI flags and the generator agree.
 * Runtime: node
 * Governing contract: STA-3294 question 7.
 */
import type { z } from "zod";

import type { GENERATOR_INPUTS } from "#node/constants/generator-inputs.constant";
import type { GeneratorKind } from "#node/types/generator-kind.type";

/** The parsed input of one generator kind. */
export type GeneratorInput<K extends GeneratorKind> = z.infer<(typeof GENERATOR_INPUTS)[K]>;
