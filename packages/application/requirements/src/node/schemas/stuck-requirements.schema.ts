/**
 * Stackra file contract:
 * Purpose: `StuckRequirements`, the output of `requirements.requirement.stuck@1`: the staff queue, oldest first.
 * Boundary: a shape class in its own file. Ids, statuses and dates only: the queue never carries an answer or a message. It registers its schema when the module loads (STA-339 replaces
 *           the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 13 and 26); ADR 0305 (one declaration per file); STA-3735.
 */
import { registerSchemas, Schema, schemaOf } from "@stackra/validation";
import { z } from "zod";

import { StuckRequirementCase } from "#node/schemas/stuck-requirement-case.schema";

/**
 * The staff queue page renders it.
 *
 * @example
 * return StuckRequirements.create({ cases });
 */
export class StuckRequirements extends Schema {
  /** One row per stuck scope and requirement. */
  cases!: StuckRequirementCase[];
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    StuckRequirements,
    z.object({
      cases: z.array(schemaOf(StuckRequirementCase)),
    }),
  ],
]);
