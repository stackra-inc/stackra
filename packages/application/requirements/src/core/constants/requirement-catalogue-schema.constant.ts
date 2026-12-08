/**
 * Stackra file contract:
 * Purpose: `REQUIREMENT_CATALOGUE_SCHEMA`, the zod shape of a whole catalogue: a version and requirements whose ids
 *          are unique.
 * Boundary: data only; dependencies (known ids, no cycle) are checked by `resolveCatalogue` after the overlay and the
 *           settings applied, because an overlay may add or remove the target of a dependency.
 * Runtime: isomorphic
 * Governing contract: STA-3735.
 */
import { z } from "zod";

import { REQUIREMENT_DEFINITION_SCHEMA } from "#core/constants/requirement-definition-schema.constant";

/** A base pack, or a resolved catalogue. */
export const REQUIREMENT_CATALOGUE_SCHEMA = z
  .strictObject({
    version: z.string().min(1).max(40),
    requirements: z.array(REQUIREMENT_DEFINITION_SCHEMA),
  })
  .refine(
    (catalogue) =>
      new Set(catalogue.requirements.map((definition) => definition.id)).size ===
      catalogue.requirements.length,
    { message: "Requirement ids must be unique" },
  );
