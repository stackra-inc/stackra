/**
 * Stackra file contract:
 * Purpose: `MemberDriverRegistry`, the interface gen augments with the driver names a member adds to a port another
 *          package declares and already lists in its own authored `DriverRegistry` stand-in (`records_scope_tokens`
 *          for `tenancy.TenantTokens`, beside the `memory | postgres` @stackra/tenancy declares), keyed by the port key.
 *          `DriverName<Port>` reads the union of both, so a product's own driver type-checks where the package's
 *          closed list alone would refuse it.
 * Boundary: empty here on purpose; each member's generated `#stackra/wiring` adds its keys through
 *           `declare module "@stackra/container" { interface MemberDriverRegistry { ... } }`. It exists because
 *           TypeScript merges an interface's properties only when every declaration gives a property the same type
 *           (TS2717): the member cannot widen the package's `DriverRegistry` entry, so it names its own drivers under
 *           the same key here instead. Gen writes a key here only for a port that is not the member's own and whose
 *           key an authored stand-in already declares; every other key stays in `DriverRegistry`.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (amendment of 2026-12-09: product drivers of the tenant stores); ADR 0294 (decisions 4
 *                     and 26); ADR 0263 (decision 9); STA-1605; STA-4009.
 */

/**
 * Port key to the driver names a member adds to another package's port, filled by gen.
 *
 * @example
 * declare module "@stackra/container" {
 *   interface MemberDriverRegistry {
 *     "tenancy.TenantTokens": "records_scope_tokens";
 *   }
 * }
 */
// oxlint-disable-next-line typescript/no-empty-interface, typescript/no-empty-object-type -- augmented by gen
export interface MemberDriverRegistry {}
