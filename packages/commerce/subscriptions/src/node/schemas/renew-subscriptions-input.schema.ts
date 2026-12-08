/**
 * Stackra file contract:
 * Purpose: `RenewSubscriptionsInput`, the input of `subscriptions.subscription.renew`: how many due subscriptions one
 *          sweep renews.
 * Boundary: a schema class.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3541.
 */
import { Int, registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/**
 * The input of `subscriptions.subscription.renew`.
 *
 * @example
 * RenewSubscriptionsInput.create(values);
 */
export class RenewSubscriptionsInput extends Schema {
  /** At most this many per sweep. */
  @Int({
    min: 1,
    max: 1000,
  })
  limit!: number;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [RenewSubscriptionsInput, z.object({ limit: z.number().int().min(1).max(1000).default(100) })],
]);
