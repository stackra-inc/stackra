/**
 * Stackra file contract:
 * Purpose: `SubscriptionPermissions`, the permissions of a customer's subscription and the renewal sweep:
 *          `subscriptions.subscription.<verb>`.
 * Boundary: statics only. A customer reads and manages their own subscriptions only (the actions compare the
 *           subscription's customer with the caller); the renewal sweep is a system permission the scheduler holds.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 16 and 20); ADR 0132 as amended; ADR 0099 (risk); STA-3541.
 */
import { Permission, Permissions } from "@stackra/iam";

/**
 * Referenced by the subscription actions and query.
 *
 * @example
 * export class CancelSubscriptionAction extends Action({ permission: SubscriptionPermissions.manage, ... }) {}
 */
export class SubscriptionPermissions extends Permissions {
  /** Read one's own subscriptions. */
  static readonly read = Permission.L0;

  /** Start, change, cancel, resume or pay one's own subscription; L2, so the customer confirms. */
  static readonly manage = Permission.L2;

  /** Run the renewal and dunning sweep; held by the platform's scheduler only. */
  static readonly renew = Permission.L3.system();
}
