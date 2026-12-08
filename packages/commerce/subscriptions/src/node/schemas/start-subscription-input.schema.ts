/**
 * Stackra file contract:
 * Purpose: `StartSubscriptionInput`, the input of `subscriptions.subscription.start`: the Market, the price and the
 *          return pages.
 * Boundary: a schema class; the customer is the caller, never an input.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3541.
 */
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/**
 * The input of `subscriptions.subscription.start`.
 *
 * @example
 * StartSubscriptionInput.create({ market: "sa", priceId: "pro_monthly_sar", returnUrl, cancelUrl });
 */
export class StartSubscriptionInput extends Schema {
  /** The Market the provider is picked by. */
  market!: string;

  /** The price to subscribe to. */
  priceId!: string;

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
    StartSubscriptionInput,
    z.object({
      market: z.string().min(2).max(16),
      priceId: z.string().min(1).max(64),
      returnUrl: z.url(),
      cancelUrl: z.url(),
      locale: z.string().max(35).optional(),
    }),
  ],
]);
