/**
 * Stackra file contract:
 * Purpose: `RenewSubscriptionsOutput`, what a renewal sweep did: how many it renewed, how many fell past due or were
 *          canceled, and how many wait on a pending answer.
 * Boundary: a schema class; counts only.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3541.
 */
import { Int, registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/**
 * What a renewal sweep did.
 *
 * @example
 * RenewSubscriptionsOutput.create(values);
 */
export class RenewSubscriptionsOutput extends Schema {
  /** Paid and renewed. */
  @Int({ min: 0 })
  renewed!: number;

  /** Failed and waiting for a retry. */
  @Int({ min: 0 })
  pastDue!: number;

  /** Ended: canceled at the period's end or after the last retry. */
  @Int({ min: 0 })
  canceled!: number;

  /** Waiting on a provider's final answer. */
  @Int({ min: 0 })
  pending!: number;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    RenewSubscriptionsOutput,
    z.object({
      renewed: z.number().int().nonnegative(),
      pastDue: z.number().int().nonnegative(),
      canceled: z.number().int().nonnegative(),
      pending: z.number().int().nonnegative(),
    }),
  ],
]);
