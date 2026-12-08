/**
 * Stackra file contract:
 * Purpose: `CancelSubscriptionInput`, the input of `subscriptions.subscription.cancel`: the subscription and whether it
 *          ends at the period's end (the default) or now.
 * Boundary: a schema class.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3541.
 */
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/**
 * The input of `subscriptions.subscription.cancel`.
 *
 * @example
 * CancelSubscriptionInput.create(values);
 */
export class CancelSubscriptionInput extends Schema {
  /** End at the period's end (keeping access to it) rather than now. */
  atPeriodEnd!: boolean;

  /** The subscription's id; the path parameter. */
  subscriptionId!: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    CancelSubscriptionInput,
    z.object({ atPeriodEnd: z.boolean().default(true), subscriptionId: z.string().min(1).max(64) }),
  ],
]);
