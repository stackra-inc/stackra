/**
 * Stackra file contract:
 * Purpose: `SubscriptionsView`, the caller's subscriptions, each as `SubscriptionView` shows it.
 * Boundary: a schema class; the list is a zod array of the view's shape (the `@Field` escape hatch).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); ADR 0095 as amended (`@Field(zod)`); STA-3541.
 */
import { Field, registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

import { SUBSCRIPTION_VIEW_SHAPE } from "#node/constants/subscription-view-shape.constant";
import type { SubscriptionView } from "#node/schemas/subscription-view.schema";

/**
 * The caller's subscriptions.
 *
 * @example
 * SubscriptionsView.create({ subscriptions: [view] });
 */
export class SubscriptionsView extends Schema {
  /** The subscriptions, newest first. */
  // reason: a list of a schema class's plain values; its zod array already holds its rules
  @Field(z.array(SUBSCRIPTION_VIEW_SHAPE))
  subscriptions!: SubscriptionView[];
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [SubscriptionsView, z.object({ subscriptions: z.array(SUBSCRIPTION_VIEW_SHAPE) })],
]);
