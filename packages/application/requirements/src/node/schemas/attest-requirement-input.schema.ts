/**
 * Stackra file contract:
 * Purpose: `AttestRequirementInput`, the input of `requirements.requirement.attest@1`: the requirement and the member's answer.
 * Boundary: a shape class in its own file. The answer is checked against the requirement's answer kind by the action (`checkAnswer`), not here, because the kind is catalogue data. It registers its schema when the module loads (STA-339 replaces
 *           the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 13 and 26); ADR 0305 (one declaration per file); STA-3735.
 */
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

import { REQUIREMENT_ID_SCHEMA } from "#core/constants/requirement-id-schema.constant";

/**
 * The raw answer; the action normalises it.
 *
 * @example
 * AttestRequirementInput.create({ requirementId: "privacy_policy_url", answer: "https://acme.example/privacy" });
 */
export class AttestRequirementInput extends Schema {
  /** The catalogue id of the requirement; the path parameter. */
  requirementId!: string;

  /** The member's answer: `yes` for a confirmation, the text, or the URL. */
  answer!: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    AttestRequirementInput,
    z.object({ requirementId: REQUIREMENT_ID_SCHEMA, answer: z.string().max(2000) }),
  ],
]);
