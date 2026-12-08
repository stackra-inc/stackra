/**
 * Stackra file contract:
 * Purpose: `CompleteRequirementInput`, the input of `requirements.requirement.complete@1`: which requirement to mark done.
 * Boundary: a shape class in its own file. It holds the record id, so the console places the action on the checklist row. It registers its schema when the module loads (STA-339 replaces
 *           the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 13 and 26); ADR 0305 (one declaration per file); STA-3735.
 */
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

import { REQUIREMENT_ID_SCHEMA } from "#core/constants/requirement-id-schema.constant";

/**
 * The requirement id only.
 *
 * @example
 * CompleteRequirementInput.create({ requirementId: "privacy_answers" });
 */
export class CompleteRequirementInput extends Schema {
  /** The catalogue id of the requirement; the path parameter. */
  requirementId!: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([[CompleteRequirementInput, z.object({ requirementId: REQUIREMENT_ID_SCHEMA })]]);
