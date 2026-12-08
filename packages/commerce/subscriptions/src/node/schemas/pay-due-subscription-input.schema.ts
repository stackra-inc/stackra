/**
 * Stackra file contract:
 * Purpose: `PayDueSubscriptionInput`, the input of `subscriptions.subscription.pay_due`: the subscription and the
 *          return pages.
 * Boundary: a schema class.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3541.
 */
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/**
 * The input of `subscriptions.subscription.pay_due`.
 *
 * @example
 * PayDueSubscriptionInput.create(values);
 */
export class PayDueSubscriptionInput extends Schema {
  /** The subscription's id; the path parameter. */
  subscriptionId!: string;

  /** Where the provider sends the customer after paying. */
  returnUrl!: string;

  /** Where it sends a customer who cancels. */
  cancelUrl!: string;

  /** The page language, a BCP 47 tag. */
  locale?: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    PayDueSubscriptionInput,
    z.object({
      subscriptionId: z.string().min(1).max(64),
      returnUrl: z.url(),
      cancelUrl: z.url(),
      locale: z.string().max(35).optional(),
    }),
  ],
]);
