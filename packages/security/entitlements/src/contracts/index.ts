/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./contracts` entry of @stackra/entitlements (the `EntitlementSource`,
 *          `EntitlementUsage`, `PlanSnapshots`, `SeatLedger`, `CatalogueVersions`, and the quota's `MeterTotals` and
 *          `QuotaWarnings` ports (stackra-309), the usage service's `MeterServiceChannel` and its `MeterTotalWire`
 *          (STA-3542), `CatalogueVersionState`
 *          and the types they name, plus `CapLiftFacts` and the limit's `EntitlementFilter`) until `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. The leaf entry: it imports no other entry of this package (ADR
 *           0294 decision 15). `EntitlementSource` names `EntitlementRef`, the structural form of an entitlement
 *           class, so it no longer needs the core base; `EntitlementKey` is its by-key form (STA-1225).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision.
 */
export { CatalogueVersionState } from "#contracts/enums/catalogue-version-state.enum";
export { CatalogueVersions } from "#contracts/ports/catalogue-versions.port";
export { EntitlementSource } from "#contracts/ports/entitlement-source.port";
export { EntitlementUsage } from "#contracts/ports/entitlement-usage.port";
export { MeterServiceChannel } from "#contracts/ports/meter-service-channel.port";
export { MeterTotals } from "#contracts/ports/meter-totals.port";
export { PlanServiceChannel } from "#contracts/ports/plan-service-channel.port";
export { PlanSnapshots } from "#contracts/ports/plan-snapshots.port";
export { QuotaWarnings } from "#contracts/ports/quota-warnings.port";
export { SeatLedger } from "#contracts/ports/seat-ledger.port";
export type { CapLiftFacts } from "#contracts/types/cap-lift-facts.type";
export type { CatalogueVersion } from "#contracts/types/catalogue-version.type";
export type { EntitlementFilter } from "#contracts/types/entitlement-filter.type";
export type { EntitlementKey } from "#contracts/types/entitlement-key.type";
export type { EntitlementRef } from "#contracts/types/entitlement-ref.type";
export type { LimitGrant } from "#contracts/types/limit-grant.type";
export type { MeterTotalWire } from "#contracts/types/meter-total-wire.type";
export type { PlanSnapshot } from "#contracts/types/plan-snapshot.type";
export type { PlanSnapshotWire } from "#contracts/types/plan-snapshot-wire.type";
export type { SeatAssignment } from "#contracts/types/seat-assignment.type";
