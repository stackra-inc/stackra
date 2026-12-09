/**
 * Stackra file contract:
 * Purpose: `ZitadelRecipeSettings`, a Compose stack's parsed `zitadel` block with the recipe's defaults filled
 *          (STA-3273).
 * Boundary: type only; `ZITADEL_RECIPE_SCHEMA` produces it. Names only, never a secret value.
 * Runtime: isomorphic
 * Governing contract: ADR 0173; STA-3273.
 */
import type { z } from "zod";

import type { ZITADEL_RECIPE_SCHEMA } from "#core/constants/zitadel-recipe-schema.constant";

/** The inputs of the `zitadel` recipe. */
export type ZitadelRecipeSettings = z.output<typeof ZITADEL_RECIPE_SCHEMA>;
