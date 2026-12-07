/**
 * Stackra file contract:
 * Purpose: `WaitlistEntryPermissions`, the permissions of the waitlist entry model: `identity.waitlist_entry.<verb>`,
 *          each with its risk (STA-3546).
 * Boundary: statics only; the value is the risk and nothing else. Keys are derived from the module, the class (minus
 *           `Permissions`) and the static, and labels are the derived i18n keys
 *           `identity::permissions.waitlist_entry.<verb>`. `join` is what the anonymous `waitlist_entry.join` derives
 *           (public, a write, so L2); `read` covers the admin list and View page gen writes; `admit` and `invite` let a
 *           person in, a new way to an account, so L3, which the panel confirms and an agent runs only with approval.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 16 and 20); ADR 0132 as amended; ADR 0208 (names); ADR 0099 (risk);
 *                     STA-3546.
 */
import { Permission, Permissions } from "@stackra/iam";

/**
 * The waitlist verbs.
 *
 * @example
 * export class AdmitWaitlistEntryAction extends Action({ key: "waitlist_entry.admit", permission: WaitlistEntryPermissions.admit }) {}
 */
export class WaitlistEntryPermissions extends Permissions {
  /** See the waitlist and an entry's email; admins only, as the emails are personal data. */
  static readonly read = Permission.L0;

  /** Put one's own email on the waitlist; L2 (a write), public and rate-limited. */
  static readonly join = Permission.L2;

  /** Let a waiting entry sign up; L3, as it opens a way to an account. */
  static readonly admit = Permission.L3;

  /** Let an email sign up without waiting (an invitation); L3, as it opens a way to an account. */
  static readonly invite = Permission.L3;
}
