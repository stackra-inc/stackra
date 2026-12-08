/**
 * Stackra file contract:
 * Purpose: `StoreConnectionProbeFake`, a `StoreConnectionProbe` for tests: it answers the state set per scope and
 *          store, and "not connected" otherwise.
 * Boundary: testing only (the `./testing` entry); never bound in a running service.
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (tests); STA-3735.
 */
import { Driver } from "@stackra/container";

import type { RequirementStore } from "#contracts/enums/requirement-store.enum";
import { StoreConnectionProbe } from "#contracts/ports/store-connection-probe.port";
import type { StoreConnectionState } from "#contracts/types/store-connection-state.type";

/**
 * Set a state, then run the check.
 *
 * @example
 * const probe = new StoreConnectionProbeFake().set("scp_a", "app_store", { connected: true, working: true, teamId: "T1", accountName: null });
 */
export class StoreConnectionProbeFake extends Driver(StoreConnectionProbe) {
  /** The states by `<scope>|<store>`. */
  private readonly states = new Map<string, StoreConnectionState>();

  /** Sets the state the probe answers for one scope and store; returns the fake for chaining. */
  set(scopeId: string, store: RequirementStore, state: StoreConnectionState): this {
    this.states.set(`${scopeId}|${store}`, state);
    return this;
  }

  /** The state set for the pair, else not connected. */
  async probe(scopeId: string, store: RequirementStore): Promise<StoreConnectionState> {
    return (
      this.states.get(`${scopeId}|${store}`) ?? {
        connected: false,
        working: false,
        teamId: null,
        accountName: null,
      }
    );
  }
}
