/**
 * Stackra file contract:
 * Purpose: `ContactRequirementSupportInput`, the input of `requirements.requirement.support@1`: the requirement and the member's message to support.
 * Boundary: a shape class in its own file. It registers its schema when the module loads (STA-339 replaces
 *           the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 13 and 26); ADR 0305 (one declaration per file); STA-3735.
 */
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

import { REQUIREMENT_ID_SCHEMA } from "#core/constants/requirement-id-schema.constant";

/**
 * The message goes to the support desk and the outbox event.
 *
 * @example
 * ContactRequirementSupportInput.create({ requirementId: "duns_number", message: "Apple cannot find our number" });
 */
export class ContactRequirementSupportInput extends Schema {
  /** The catalogue id of the requirement; the path parameter. */
  requirementId!: string;

  /** The member's message, one to 2,000 characters. */
  message!: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    ContactRequirementSupportInput,
    z.object({ requirementId: REQUIREMENT_ID_SCHEMA, message: z.string().trim().min(1).max(2000) }),
  ],
]);
