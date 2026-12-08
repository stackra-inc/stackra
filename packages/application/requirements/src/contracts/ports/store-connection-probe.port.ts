/**
 * Stackra file contract:
 * Purpose: `StoreConnectionProbe`, the port the automatic store checks ask about a scope's store-account connection:
 *          does it exist, does it work, which team does it reach.
 * Boundary: a port. The shipped driver (`UnconnectedStoreConnectionProbeDriver`) answers "not connected" for every
 *           scope, so the connection checks fail closed until a host binds the driver over STA-3666's invite-first
 *           connections (`@Replaces(StoreConnectionProbe)`). Never returns a key or a secret.
 * Runtime: isomorphic
 * Governing contract: STA-3666; ADR 0545 (decision 6); STA-3735.
 */
import { Port } from "@stackra/contracts";

import type { RequirementStore } from "#contracts/enums/requirement-store.enum";
import type { StoreConnectionState } from "#contracts/types/store-connection-state.type";

/**
 * Answers for one scope and store at a time.
 *
 * @example
 * export class VaultStoreConnectionProbeDriver extends Driver(StoreConnectionProbe) {
 *   async probe(scopeId: string, store: RequirementStore): Promise<StoreConnectionState> { … }
 * }
 */
export abstract class StoreConnectionProbe extends Port {
  /** Type-only port key. */
  declare readonly "~key": "requirements.StoreConnectionProbe";

  /** The scope's connection for `store`, checked now. */
  abstract probe(scopeId: string, store: RequirementStore): Promise<StoreConnectionState>;
}
