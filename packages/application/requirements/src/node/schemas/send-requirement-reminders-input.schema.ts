/**
 * Stackra file contract:
 * Purpose: `SendRequirementRemindersInput`, the input of `requirements.requirement.remind@1`: how many states the daily job visits at most per scope.
 * Boundary: a shape class in its own file. The cron passes it (`job.cron.input`). It registers its schema when the module loads (STA-339 replaces
 *           the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 13 and 26); ADR 0305 (one declaration per file); STA-3735.
 */
import { Int, registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/**
 * Bounded, so one scope cannot hold a worker.
 *
 * @example
 * SendRequirementRemindersInput.create({ limit: 1000 });
 */
export class SendRequirementRemindersInput extends Schema {
  /** The most state rows visited in one run. */
  @Int({
    min: 1,
    max: 10_000,
  })
  limit = 1000;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    SendRequirementRemindersInput,
    z.object({ limit: z.number().int().min(1).max(10_000).default(1000) }),
  ],
]);
