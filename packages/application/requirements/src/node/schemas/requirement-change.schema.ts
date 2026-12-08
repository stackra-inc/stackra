/**
 * Stackra file contract:
 * Purpose: `RequirementChange`, the output of the Requirements Center's write actions (start, attest, wait, complete, check): the requirement's status, answer and last check after the call.
 * Boundary: a shape class in its own file. The console reloads the checklist from the list query; this answers the row at once. It registers its schema when the module loads (STA-339 replaces
 *           the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 13 and 26); ADR 0305 (one declaration per file); STA-3735.
 */
import { Enum } from "@stackra/contracts";
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

import { RequirementStatus } from "#contracts/enums/requirement-status.enum";

/**
 * The row after the change.
 *
 * @example
 * return RequirementChange.create({ requirementId, status: "done", answer: "yes", lastCheckPassed: null, lastCheckCode: null });
 */
export class RequirementChange extends Schema {
  /** The catalogue id. */
  requirementId!: string;

  /** The status after the call. */
  status!: RequirementStatus;

  /** The recorded answer; null when none. */
  answer!: string | null;

  /** Whether the last automatic check passed; null before the first. */
  lastCheckPassed!: boolean | null;

  /** The last automatic check's code; null before the first. */
  lastCheckCode!: string | null;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    RequirementChange,
    z.object({
      requirementId: z.string(),
      status: z.enum(Enum.values(RequirementStatus)),
      answer: z.string().nullable(),
      lastCheckPassed: z.boolean().nullable(),
      lastCheckCode: z.string().nullable(),
    }),
  ],
]);
