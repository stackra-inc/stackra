/**
 * Stackra file contract:
 * Purpose: `RenewSubscriptionsAction`, `subscriptions.subscription.renew@1`: the scheduler's sweep: renews every
 *          subscription whose period ended, retries the past-due ones whose retry day came, and ends those set to
 *          cancel.
 * Boundary: a system permission in the platform area; the host's scheduler calls it every few minutes. Each charge has
 *           a reference stable per period and attempt, so a sweep that runs twice never charges twice.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2, 3, 16 and 21); ADR 0136 (decision 5); STA-3541.
 */
import { Action, type ActionContext, Idempotency } from "@stackra/actions";
import { ActorKind, ApiArea, HttpMethod } from "@stackra/contracts";
import type { SettingsReader } from "@stackra/settings";

import { SubscriptionStatus } from "#contracts/enums/subscription-status.enum";
import { subscriptionRulesOf } from "#core/functions/subscription-rules-of.function";
import type { SubscriptionService } from "#core/services/subscription.service";
import { SubscriptionsSettings } from "#core/subscriptions.settings";
import { SubscriptionPermissions } from "#node/access/subscription.permissions";
import type { RenewSubscriptionsInput } from "#node/schemas/renew-subscriptions-input.schema";
import { RenewSubscriptionsOutput } from "#node/schemas/renew-subscriptions-output.schema";

/**
 * The scheduler's sweep.
 *
 * @example
 * await pipeline.execute(RenewSubscriptionsAction, input, { actor });
 */
export class RenewSubscriptionsAction extends Action({
  key: "subscription.renew",
  permission: SubscriptionPermissions.renew,
  area: ApiArea.Platform,
  actors: [ActorKind.Service],
  idempotency: Idempotency.Optional,
  endpoint: { method: HttpMethod.Post, path: "/platform/subscriptions/renewals" },
}) {
  /** The subscription lifecycle. */
  private readonly subscriptions: SubscriptionService;

  /** The grace and dunning days. */
  private readonly settings: SettingsReader;

  /**
   * @param subscriptions - the subscription lifecycle.
   * @param settings - the grace and dunning days.
   */
  constructor(subscriptions: SubscriptionService, settings: SettingsReader) {
    super();
    this.subscriptions = subscriptions;
    this.settings = settings;
  }

  /** Runs the call. */
  async handle(
    input: RenewSubscriptionsInput,
    ctx: ActionContext,
  ): Promise<RenewSubscriptionsOutput> {
    const rules = subscriptionRulesOf(await this.settings.get(SubscriptionsSettings));
    const now = ctx.now();
    const after = await this.subscriptions.renewDue(rules, now, input.limit);
    const count = (status: SubscriptionStatus): number =>
      after.filter((subscription) => subscription.status === status).length;
    const pending = after.filter(
      (subscription) =>
        subscription.status !== SubscriptionStatus.PastDue &&
        subscription.nextRetryAt !== undefined &&
        subscription.nextRetryAt.getTime() > now.getTime(),
    ).length;
    const output = {
      renewed: count(SubscriptionStatus.Active) - pending,
      pastDue: count(SubscriptionStatus.PastDue),
      canceled: count(SubscriptionStatus.Canceled),
      pending,
    };
    ctx.audit(output);
    return RenewSubscriptionsOutput.create(output);
  }
}
