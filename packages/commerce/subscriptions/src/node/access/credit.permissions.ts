/**
 * Stackra file contract:
 * Purpose: `CreditPermissions`, the permissions of a customer's credits: `subscriptions.credit.<verb>`.
 * Boundary: statics only. A customer reads and buys for themselves only (the caller is the customer).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 16 and 20); ADR 0132 as amended; ADR 0099 (risk); STA-3541.
 */
import { Permission, Permissions } from "@stackra/iam";

/**
 * Referenced by the credit action and query.
 *
 * @example
 * export class PurchaseCreditPackAction extends Action({ permission: CreditPermissions.purchase, ... }) {}
 */
export class CreditPermissions extends Permissions {
  /** Read one's own credit balance. */
  static readonly read = Permission.L0;

  /** Buy a credit pack; L2, so the customer confirms. */
  static readonly purchase = Permission.L2;
}
