/**
 * Stackra file contract:
 * Purpose: `ACTIONS_IDEMPOTENCY_HOLDER_CODEMOD`, 0.34.0: an Idempotency-Key's result commits with the call, and `IdempotencyStore` takes a
 *          lease and a holder token.
 * Boundary: data only; a note with the manual step (`stackra gen` runs last in every upgrade).
 * Runtime: node
 * Governing contract: ADR 0199 (decision 2); ADR 0013 (decision 5); STA-145; changeset idempotency-result-commits-with-the-call (fa7235b).
 */
import type { UpgradeCodemod } from "#node/upgrade/types/upgrade-codemod.type";

/** The idempotency result commits with the call; the store port takes a holder. */
export const ACTIONS_IDEMPOTENCY_HOLDER_CODEMOD: UpgradeCodemod = {
  id: "actions-idempotency-holder",
  version: "0.34.0",
  title: "IdempotencyStore takes a lease and a holder token, and gains extend",
  note: "An Idempotency-Key's result now commits with the action's writes and a committed call never frees its key; a claim holds its key for a 15-minute lease, separate from the 24-hour replay window. Only a custom IdempotencyStore changes (the shipped memory, Valkey and Postgres drivers already do): claim(key, fingerprint, lease, holder) takes the lease and the call's holder token; the new extend(key, fingerprint, ttl, holder) keeps the holder's claim held for the window and resolves false when the claim was lost; complete(key, fingerprint, output, ttl, holder) takes the fingerprint, the window and the holder; release(key, holder) frees only the holder's claim. Port each class that extends IdempotencyStore from @stackra/actions.",
  source: "fa7235b, STA-2797",
};
