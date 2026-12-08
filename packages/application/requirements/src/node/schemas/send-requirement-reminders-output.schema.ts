/**
 * Stackra file contract:
 * Purpose: `SendRequirementRemindersOutput`, the output of `requirements.requirement.remind@1`: how many reminders went out and how many states the staff queue holds for the scope.
 * Boundary: a shape class in its own file. It registers its schema when the module loads (STA-339 replaces
 *           the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 13 and 26); ADR 0305 (one declaration per file); STA-3735.
 */
import { Int, registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/**
 * Holds the run's counts only, never a member's data.
 *
 * @example
 * return SendRequirementRemindersOutput.create({ reminded: 2, queued: 1 });
 */
export class SendRequirementRemindersOutput extends Schema {
  /** Reminders recorded in this run. */
  @Int({ min: 0 })
  reminded!: number;

  /** States of the scope in the staff queue after the run. */
  @Int({ min: 0 })
  queued!: number;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    SendRequirementRemindersOutput,
    z.object({ reminded: z.number().int().min(0), queued: z.number().int().min(0) }),
  ],
]);
