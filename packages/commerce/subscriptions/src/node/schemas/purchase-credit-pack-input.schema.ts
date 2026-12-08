/**
 * Stackra file contract:
 * Purpose: `PurchaseCreditPackInput`, the input of `subscriptions.credit.purchase`: the Market, the pack and the return
 *          pages.
 * Boundary: a schema class; the customer is the caller.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3541.
 */
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/**
 * The input of `subscriptions.credit.purchase`.
 *
 * @example
 * PurchaseCreditPackInput.create(values);
 */
export class PurchaseCreditPackInput extends Schema {
  /** The Market the provider is picked by. */
  market!: string;

  /** The pack to buy. */
  packCode!: string;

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
    PurchaseCreditPackInput,
    z.object({
      market: z.string().min(2).max(16),
      packCode: z.string().min(1).max(64),
      returnUrl: z.url(),
      cancelUrl: z.url(),
      locale: z.string().max(35).optional(),
    }),
  ],
]);
