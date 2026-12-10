/**
 * Stackra file contract:
 * Purpose: `DriverRegistry`, the interface gen augments with the driver names it found per port, keyed by the port
 *          key (`<member>.<PortClass>`), so a `DriverName<Port>` config field and runway values are checked.
 * Boundary: empty here on purpose (its port classes are in `PortRegistry`); each member's generated `#stackra/wiring` adds its ports through
 *           `declare module "@stackra/container" { interface DriverRegistry { ... } }`. A key an authored stand-in
 *           already declares (a package naming every driver of its own port) is never declared twice: a member's own
 *           drivers of that port go to `MemberDriverRegistry` under the same key (ADR 0541 amendment of 2026-12-09).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 4: a driver choice is a config field typed `DriverName<Port>`); ADR 0263
 *                     (decision 9).
 */

/**
 * Port key to driver names, filled by gen.
 *
 * @example
 * declare module "@stackra/container" {
 *   interface DriverRegistry {
 *     "loyalty_kit.LoyaltyLedger": "postgres" | "memory";
 *   }
 * }
 */
// oxlint-disable-next-line typescript/no-empty-interface, typescript/no-empty-object-type -- augmented by gen
export interface DriverRegistry {}
