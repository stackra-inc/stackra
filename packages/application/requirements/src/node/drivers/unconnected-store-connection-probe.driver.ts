/**
 * Stackra file contract:
 * Purpose: `UnconnectedStoreConnectionProbeDriver`, the shipped driver of `StoreConnectionProbe`: it answers "not
 *          connected" for every scope and store.
 * Boundary: fail-closed stand-in until a host binds the driver over STA-3666's invite-first store-account connections
 *           (`@Replaces(StoreConnectionProbe)`): with it the `store_connection`, `team_not_platform` and (through them)
 *           the seller checks never pass, so the publishing gate cannot open on an unverified connection.
 * Runtime: node
 * Governing contract: STA-3666; ADR 0545 (decision 6); STA-3735.
 */
import { Driver } from "@stackra/container";

import type { RequirementStore } from "#contracts/enums/requirement-store.enum";
import { StoreConnectionProbe } from "#contracts/ports/store-connection-probe.port";
import type { StoreConnectionState } from "#contracts/types/store-connection-state.type";

/**
 * Nothing is connected until a real driver says so.
 *
 * @example
 * await new UnconnectedStoreConnectionProbeDriver().probe(scopeId, "app_store"); // { connected: false, … }
 */
export class UnconnectedStoreConnectionProbeDriver extends Driver(StoreConnectionProbe) {
  /** Answers that no connection exists, for every scope and store, so the connection checks fail closed. */
  async probe(_scopeId: string, _store: RequirementStore): Promise<StoreConnectionState> {
    return { connected: false, working: false, teamId: null, accountName: null };
  }
}
