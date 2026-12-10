/**
 * Stackra file contract:
 * Purpose: `RegisteredDriverNames<P>`, the driver names under every `PortRegistry` key whose class instance is the
 *          same type as port `P`, or `never` when no key matches. A key's names are its package's (`DriverRegistry`)
 *          and those a member adds (`MemberDriverRegistry`), through `PortDriverNames`.
 * Boundary: a type only. Identity is structural (mutually assignable): two unbranded ports with identical members
 *           both match, which widens the union and never narrows wrongly. A key counts when `PortRegistry` has it and
 *           either driver registry names drivers for it.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26); ADR 0541 (amendment of 2026-12-09); STA-1810; STA-4009.
 */
import type { Port } from "@stackra/contracts";

import type { DriverRegistry } from "#core/types/driver-registry.type";
import type { MemberDriverRegistry } from "#core/types/member-driver-registry.type";
import type { PortDriverNames } from "#core/types/port-driver-names.type";
import type { PortRegistry } from "#core/types/port-registry.type";

/** The port keys `PortRegistry` has a class for and at least one driver registry names drivers for. */
type NamedPortKeys = keyof PortRegistry & (keyof DriverRegistry | keyof MemberDriverRegistry);

/** The names registered for the port class that `P` is an instance of. */
export type RegisteredDriverNames<P extends Port> = {
  [K in NamedPortKeys]: PortRegistry[K] extends abstract new (...args: never[]) => infer I
    ? [I] extends [P]
      ? [P] extends [I]
        ? PortDriverNames<K>
        : never
      : never
    : never;
}[NamedPortKeys];
