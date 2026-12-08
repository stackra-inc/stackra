/**
 * Stackra file contract:
 * Purpose: `SubscriptionsModule`, the root module of @stackra/subscriptions: what it shares with a host's modules
 *          (`SubscriptionService`, `CreditService`). A host takes it by listing the package as a dependency; gen
 *          discovers the actions, queries and drivers and writes the wiring.
 * Boundary: the key is the package key (`subscriptions`). `SubscriptionPayments` binds the `payments` driver (the
 *           payments package's Connections take the money); `Subscriptions`, `SubscriptionPlans` and
 *           `CreditBalances` bind their memory drivers until a host binds durable ones (`@Replaces`). The host's
 *           scheduler calls `subscriptions.subscription.renew` every few minutes, and its payments webhook calls
 *           `SubscriptionService#paymentSucceeded` and `CreditService#grantPurchase` with the confirmed reference.
 * Runtime: node
 * Governing contract: ADR 0294 (rule R12, decisions 13 and 16); ADR 0263 (generated wiring); STA-3541.
 */
import { Module } from "@stackra/container";

import { CreditService } from "#core/services/credit.service";
import { SubscriptionService } from "#core/services/subscription.service";

/**
 * The root module of @stackra/subscriptions; its key is the package name without its scope, in snake_case.
 *
 * @example
 * // services/billing/package.json
 * { "dependencies": { "@stackra/subscriptions": "workspace:*" } }
 */
export class SubscriptionsModule extends Module({
  imports: [],
  exports: [SubscriptionService, CreditService],
}) {}
