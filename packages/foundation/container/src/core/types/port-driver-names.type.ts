/**
 * Stackra file contract:
 * Purpose: `PortDriverNames<K>`, the driver names registered under port key `K`: the names its package declares in
 *          `DriverRegistry` and the names a member adds in `MemberDriverRegistry`, or `never` when neither has `K`.
 * Boundary: a type only; `DriverName<Port>` and `RegisteredDriverNames<Port>` read a key's names through it, so a
 *           member's own driver of another package's port (ADR 0541 amendment of 2026-12-09) counts in all three of
 *           `DriverName`'s branches. A name in neither registry is still an error.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (amendment of 2026-12-09); ADR 0294 (decisions 4 and 26); ADR 0263 (decision 9);
 *                     STA-4009.
 */
import type { DriverRegistry } from "#core/types/driver-registry.type";
import type { MemberDriverRegistry } from "#core/types/member-driver-registry.type";

/**
 * The driver names of port key `K`, from both registries.
 *
 * @example
 * type Names = PortDriverNames<"tenancy.TenantTokens">; // "memory" | "postgres" | "records_scope_tokens"
 */
export type PortDriverNames<K> =
  | (K extends keyof DriverRegistry ? DriverRegistry[K] : never)
  | (K extends keyof MemberDriverRegistry ? MemberDriverRegistry[K] : never);
