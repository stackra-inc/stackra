/**
 * Stackra file contract:
 * Purpose: `CreditBalanceQuery`, `subscriptions.credit.balance`: the caller's live credits (granted, not spent, not
 *          expired).
 * Boundary: the caller's own only.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2, 16 and 21); STA-3541 (credit packs).
 */
import { Query, type QueryContext } from "@stackra/actions";
import { ActorKind, HttpMethod } from "@stackra/contracts";

import type { CreditService } from "#core/services/credit.service";
import { CreditPermissions } from "#node/access/credit.permissions";
import type { CreditBalanceInput } from "#node/schemas/credit-balance-input.schema";
import { CreditBalanceView } from "#node/schemas/credit-balance-view.schema";

/**
 * Reads the caller's balance.
 *
 * @example
 * const { credits } = await pipeline.execute(CreditBalanceQuery, {}, { actor });
 */
export class CreditBalanceQuery extends Query({
  key: "credit.balance",
  permission: CreditPermissions.read,
  actors: [ActorKind.User],
  endpoint: { method: HttpMethod.Get, path: "/app/credits/balance" },
}) {
  /** The credit balances. */
  private readonly credits: CreditService;

  /**
   * @param credits - credit balances.
   */
  constructor(credits: CreditService) {
    super();
    this.credits = credits;
  }

  /** The caller's live credits. */
  async handle(_input: CreditBalanceInput, ctx: QueryContext): Promise<CreditBalanceView> {
    return CreditBalanceView.create({
      credits: await this.credits.balance(ctx.actor.id, ctx.now()),
    });
  }
}
