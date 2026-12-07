/**
 * Stackra file contract:
 * Purpose: `StandingBlock`, what a tenant's standing blocks: `nothing` (every call runs), `actions` (writes are refused,
 *          reads still run, so the tenant can see and export its data) or `everything` (every call is refused).
 * Boundary: an `Enum.of` value plus the type of the same name; the value of `TenantStandingConfig.suspended` and
 *           `.closed`. Codes are configuration values, so a code never changes.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 16 and 19: configuration, not code); STA-3545.
 */
import { Enum } from "@stackra/contracts";

/** What a standing blocks. */
export const StandingBlock = Enum.of({
  /** Every call runs. */
  Nothing: "nothing",
  /** Actions are refused; queries still run. */
  Actions: "actions",
  /** Every call is refused. */
  Everything: "everything",
});

/** One of the codes above. */
export type StandingBlock = Enum.Value<typeof StandingBlock>;
