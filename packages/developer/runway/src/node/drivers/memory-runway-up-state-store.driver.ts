/**
 * Stackra file contract:
 * Purpose: `MemoryRunwayUpStateStoreDriver`, the in-memory driver of the `RunwayUpStateStore` port (STA-3856): resume
 *          states by `<product>-<environment>` in a map, and every write kept in order, for tests of `runway up`.
 * Boundary: calls nothing outside the process.
 * Runtime: node
 * Governing contract: STA-3856.
 */
import { Driver } from "@stackra/container";

import { RunwayUpStateStore } from "#core/ports/runway-up-state-store.port";
import type { RunwayUpState } from "#core/types/runway-up-state.type";

/**
 * Resume states in memory.
 *
 * @example
 * const store = new MemoryRunwayUpStateStoreDriver();
 * store.states.get("os-staging")?.stoppedAt; // "dns"
 */
export class MemoryRunwayUpStateStoreDriver extends Driver(RunwayUpStateStore) {
  /** The states by `<product>-<environment>`; a test seeds an earlier run here. */
  readonly states = new Map<string, RunwayUpState>();

  /** Every write, in order. */
  readonly writes: RunwayUpState[] = [];

  /** The state, or `undefined`. */
  override async read(product: string, environment: string): Promise<RunwayUpState | undefined> {
    return this.states.get(`${product}-${environment}`);
  }

  /** Keeps the state and records the write. */
  override async write(state: RunwayUpState): Promise<void> {
    this.states.set(`${state.product}-${state.environment}`, state);
    this.writes.push(state);
  }
}
