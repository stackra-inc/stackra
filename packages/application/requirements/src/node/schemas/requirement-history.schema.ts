/**
 * Stackra file contract:
 * Purpose: `RequirementHistory`, the output of `requirements.requirement.history@1`: a requirement's audit trail, newest first.
 * Boundary: a shape class in its own file. It registers its schema when the module loads (STA-339 replaces
 *           the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 13 and 26); ADR 0305 (one declaration per file); STA-3735.
 */
import { registerSchemas, Schema, schemaOf } from "@stackra/validation";
import { z } from "zod";

import { RequirementHistoryEntry } from "#node/schemas/requirement-history-entry.schema";

/**
 * Who did what, when.
 *
 * @example
 * return RequirementHistory.create({ requirementId, entries });
 */
export class RequirementHistory extends Schema {
  /** The catalogue id. */
  requirementId!: string;

  /** The entries, newest first. */
  entries!: RequirementHistoryEntry[];
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    RequirementHistory,
    z.object({
      requirementId: z.string(),
      entries: z.array(schemaOf(RequirementHistoryEntry)),
    }),
  ],
]);
