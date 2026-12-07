/**
 * Stackra file contract:
 * Purpose: `CustomHostnamePermissions`, the permissions of a scope's custom hostname: `tenancy.custom_hostname.<verb>`,
 *          each with its risk (STA-3549).
 * Boundary: statics only; the value is the risk and nothing else. Keys are derived from the module, the class (minus
 *           `Permissions`) and the static. `poll` reads the provider's state of one hostname and changes nothing, so
 *           L0; the query still answers only a hostname of the caller's own tenant.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 16 and 20); ADR 0132 as amended; ADR 0099 (risk); ADR 0276; STA-3549.
 */
import { Permissions } from "@stackra/container";
import { Permission } from "@stackra/contracts";

/**
 * The custom-hostname verbs.
 *
 * @example
 * export class PollCustomHostnameQuery extends Query({ key: "custom_hostname.poll", permission: CustomHostnamePermissions.poll }) {}
 */
export class CustomHostnamePermissions extends Permissions {
  /** Read where a custom hostname stands at the provider and which TXT records are still to add. */
  static readonly poll = Permission.L0;
}
