/**
 * Stackra file contract:
 * Purpose: `shareMoveAllowed(stored, next, tenant)`, whether the running call's tenant may move a cross-tenant share
 *          from its stored state to `next`'s: only the proposer creates one, as `proposed`; only the receiver accepts
 *          (naming its record) or declines; either party revokes, in its own name, a share still proposed or active.
 * Boundary: pure. It judges the state only (status, target, who revoked); the fixed terms are `sameShareTerms`'s. The
 *           `postgres` share store asks it after locking both copies and before writing either, because it writes the
 *           other party's copy from inside that party's isolation: a party may make its own moves there and no other,
 *           whatever `TenantShareService` was told. A save that changes no state is allowed.
 * Runtime: node
 * Governing contract: ADR 0343 (decisions 1 and 5); ADR 0541 (second slice); ADR 0239.
 */
import type { PublicId } from "@stackra/contracts";

import { ShareStatus } from "#core/enums/share-status.enum";
import type { SharedRecordRef } from "#core/types/shared-record-ref.type";
import type { TenantShare } from "#core/types/tenant-share.type";

/** Whether `a` and `b` name the same record, or are both absent. */
function sameRecord(a: SharedRecordRef | undefined, b: SharedRecordRef | undefined): boolean {
  return a === undefined || b === undefined ? a === b : a.kind === b.kind && a.id === b.id;
}

/**
 * Whether `tenant` may move the share from `stored` (its copy as stored, `undefined` when it is new) to `next`.
 *
 * @example
 * shareMoveAllowed(proposed, { ...proposed, status: "active", target }, proposed.receiver); // true
 * shareMoveAllowed(proposed, { ...proposed, status: "active", target }, proposed.proposer); // false
 */
export function shareMoveAllowed(
  stored: TenantShare | undefined,
  next: TenantShare,
  tenant: PublicId<"scp">,
): boolean {
  if (stored === undefined)
    return (
      tenant === next.proposer &&
      next.status === ShareStatus.Proposed &&
      next.target === undefined &&
      next.revokedBy === undefined
    );
  const keepsTarget = sameRecord(stored.target, next.target);
  const keepsRevoker = stored.revokedBy === next.revokedBy;
  if (next.status === stored.status) return keepsTarget && keepsRevoker;
  const open = stored.status === ShareStatus.Proposed;
  // the receiver answers a proposal: accepting names its record, declining names none
  if (next.status === ShareStatus.Active)
    return open && tenant === next.receiver && next.target !== undefined && keepsRevoker;
  if (next.status === ShareStatus.Declined)
    return open && tenant === next.receiver && keepsTarget && keepsRevoker;
  // either party ends a live share, in its own name; nothing ever goes back to proposed
  if (next.status === ShareStatus.Revoked)
    return (
      (open || stored.status === ShareStatus.Active) && next.revokedBy === tenant && keepsTarget
    );
  return false;
}
