/**
 * Stackra file contract:
 * Purpose: `CreditGrant`, credits a customer holds from one purchase: the pack, how many were granted and remain,
 *          and when they expire.
 * Boundary: a type only. The grant's id is the purchase's payment reference, so a payment granted twice (a retried
 *           webhook) grants once. Consumption takes from the grant that expires first.
 * Runtime: isomorphic
 * Governing contract: STA-3541 (credit packs).
 */

/** A credit grant. */
export interface CreditGrant {
  /** The purchase's payment reference. */
  readonly id: string;

  /** The customer it belongs to. */
  readonly customerId: string;

  /** The pack bought. */
  readonly packCode: string;

  /** How many credits were granted. */
  readonly credits: number;

  /** How many credits are left. */
  readonly remaining: number;

  /** When it was granted. */
  readonly grantedAt: Date;

  /** When the remaining credits lapse; absent never. */
  readonly expiresAt?: Date;
}
