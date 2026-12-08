/**
 * Stackra file contract:
 * Purpose: `SUBSCRIPTION_VIEW_SHAPE`, the zod shape of one subscription as its customer sees it.
 * Boundary: a constant only; shared by `SubscriptionView` and `SubscriptionsView`.
 * Runtime: node
 * Governing contract: STA-3541.
 */
import { z } from "zod";

/** One subscription's view. */
export const SUBSCRIPTION_VIEW_SHAPE = z.object({
  failedAttempts: z.number().int().nonnegative(),
  id: z.string(),
  priceId: z.string(),
  pendingPriceId: z.string().optional(),
  status: z.string(),
  currentPeriodStart: z.date(),
  currentPeriodEnd: z.date(),
  trialEndsAt: z.date().optional(),
  cancelAtPeriodEnd: z.boolean(),
  canceledAt: z.date().optional(),
  nextRetryAt: z.date().optional(),
  entitled: z.boolean(),
});
