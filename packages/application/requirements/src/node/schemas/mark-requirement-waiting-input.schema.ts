/**
 * Stackra file contract:
 * Purpose: `MarkRequirementWaitingInput`, the input of `requirements.requirement.wait@1`: the requirement now waiting on the store, and an optional note.
 * Boundary: a shape class in its own file. It registers its schema when the module loads (STA-339 replaces
 *           the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 13 and 26); ADR 0305 (one declaration per file); STA-3735.
 */
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

import { REQUIREMENT_ID_SCHEMA } from "#core/constants/requirement-id-schema.constant";

/**
 * The note lands in the audit trail.
 *
 * @example
 * MarkRequirementWaitingInput.create({ requirementId: "apple_org_enrolment", note: "Apple case 1234" });
 */
export class MarkRequirementWaitingInput extends Schema {
  /** The catalogue id of the requirement; the path parameter. */
  requirementId!: string;

  /** What the member is waiting for, in their words (a case number, a date); null for none. */
  note: string | null = null;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    MarkRequirementWaitingInput,
    z.object({
      requirementId: REQUIREMENT_ID_SCHEMA,
      note: z.string().trim().max(500).nullable().default(null),
    }),
  ],
]);
