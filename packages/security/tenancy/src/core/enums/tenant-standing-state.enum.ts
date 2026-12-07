/**
 * Stackra file contract:
 * Purpose: `TenantStandingState`, where a tenant stands with the platform: `active` (it may act), `suspended` (held,
 *          for example for an unpaid bill or abuse, and reinstated later) or `closed` (cancelled, its data kept only
 *          until its purge).
 * Boundary: an `Enum.of` value plus the type of the same name. The owner of tenant state (the OS tenancy service) maps
 *           its own lifecycle onto these three: `trial`, `active` and `past_due` are `active`, `suspended` is
 *           `suspended`, `cancelled` is `closed`. What each one blocks is configuration (`TenantStandingConfig`), never
 *           code. Codes travel between services, so a code never changes.
 * Runtime: isomorphic
 * Governing contract: ADR 0138 (as amended: tenancy is the first step); ADR 0294 (decision 16); STA-3545.
 */
import { Enum } from "@stackra/contracts";

/** The standings of a tenant. */
export const TenantStandingState = Enum.of({
  /** The tenant may act. */
  Active: "active",
  /** The tenant is held; what it may still do is `TenantStandingConfig.suspended`. */
  Suspended: "suspended",
  /** The tenant is closed until its purge; what it may still do is `TenantStandingConfig.closed`. */
  Closed: "closed",
});

/** One of the codes above. */
export type TenantStandingState = Enum.Value<typeof TenantStandingState>;
