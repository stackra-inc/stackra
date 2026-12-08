/**
 * Stackra file contract:
 * Purpose: `ChangeSubscriptionPlanInput`, the input of `subscriptions.subscription.change_plan`: the subscription and
 *          the new price.
 * Boundary: a schema class; the new price bills from the next renewal.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3541.
 */
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/**
 * The input of `subscriptions.subscription.change_plan`.
 *
 * @example
 * ChangeSubscriptionPlanInput.create(values);
 */
export class ChangeSubscriptionPlanInput extends Schema {
  /** The subscription's id; the path parameter. */
  subscriptionId!: string;

  /** The price to switch to. */
  priceId!: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    ChangeSubscriptionPlanInput,
    z.object({ subscriptionId: z.string().min(1).max(64), priceId: z.string().min(1).max(64) }),
  ],
]);
