/**
 * Stackra file contract:
 * Purpose: `SubscriptionView`, one subscription as its customer sees it: the price, a pending change, the state, the
 *          period, the trial, cancellation, dunning and whether it grants access now.
 * Boundary: a schema class; the saved payment token is never in it.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3541.
 */
import { Int, registerSchemas, Schema } from "@stackra/validation";

import { SUBSCRIPTION_VIEW_SHAPE } from "#node/constants/subscription-view-shape.constant";

/**
 * One subscription as its customer sees it.
 *
 * @example
 * SubscriptionView.create(values);
 */
export class SubscriptionView extends Schema {
  /** Failed renewal attempts since the last payment. */
  @Int({ min: 0 })
  failedAttempts!: number;

  /** The subscription's id. */
  id!: string;

  /** The price it bills. */
  priceId!: string;

  /** The price it switches to at the next renewal. */
  pendingPriceId?: string;

  /** Its lifecycle state. */
  status!: string;

  /** When the period started. */
  currentPeriodStart!: Date;

  /** When it ends: the next renewal. */
  currentPeriodEnd!: Date;

  /** When the trial ends. */
  trialEndsAt?: Date;

  /** Whether it ends at the period's end. */
  cancelAtPeriodEnd!: boolean;

  /** When it ended. */
  canceledAt?: Date;

  /** When dunning tries again. */
  nextRetryAt?: Date;

  /** Whether it grants access now. */
  entitled!: boolean;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([[SubscriptionView, SUBSCRIPTION_VIEW_SHAPE]]);
