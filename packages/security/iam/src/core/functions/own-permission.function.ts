/**
 * Stackra file contract:
 * Purpose: `ownPermission(permission)`, the `.own` form of a permission key (`tickets.ticket.read` →
 *          `tickets.ticket.read.own`), for a role that may use the permission only on its principal's own records.
 * Boundary: pure; resolves a registered `Permission` static to its key first (`permissionKey`), and refuses a key that
 *           already ends in `.own` so the suffix is never doubled. It names a grant; the decision point decides.
 * Runtime: isomorphic
 * Governing contract: ADR 0208 (amendment of 2026-12-09, STA-3980: the `.own` suffix).
 */
import { permissionKey } from "@stackra/container";
import type { Permission } from "@stackra/contracts";

import { OWN_SUFFIX } from "#core/constants/own-suffix.constant";

/**
 * The `.own` key of `permission`.
 *
 * @throws TypeError when `permission` is a static gen has not registered, or the key already ends in `.own`.
 * @example
 * ownPermission("tickets.ticket.read"); // "tickets.ticket.read.own"
 * // a custom role row: { key: "support.agent", permissions: [ownPermission(TicketPermissions.read)] }
 */
export function ownPermission(permission: Permission | string): string {
  const key = permissionKey(permission);
  if (key.endsWith(OWN_SUFFIX))
    throw new TypeError(`"${key}" is already an own permission: the suffix is added once`);
  return `${key}${OWN_SUFFIX}`;
}
