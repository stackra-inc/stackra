/**
 * Stackra file contract:
 * Purpose: `MemoryDecisionStoreDriver`, the in-process `DecisionStore`: bindings and used tokens in memory, shared by
 *          every assistant server built in the process (tests, a single-process host), with expired bindings pruned
 *          as new ones arrive and a cap on how many it holds.
 * Boundary: one process only; a restart loses every binding, and the server re-issues those of runs still parked when
 *           their thread reconnects. `claim` is atomic within the process (JavaScript runs it in one turn).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 23 and 24).
 */
import { Driver } from "@stackra/container";

import { DecisionStore } from "#contracts/ports/decision-store.port";
import type { DecisionBinding } from "#contracts/types/decision-binding.type";

/** The most bindings the store holds; the oldest go first. */
const MAX_BINDINGS = 10_000;

/**
 * Keeps decision bindings in memory.
 *
 * @example
 * const decisions = new MemoryDecisionStoreDriver(); // share one between server instances
 */
export class MemoryDecisionStoreDriver extends Driver(DecisionStore) {
  /** The bindings by token, oldest first. */
  private readonly bindings = new Map<string, DecisionBinding>();

  /** The used tokens. */
  private readonly used = new Set<string>();

  /** Implements `DecisionStore.put`, documented there. */
  async put(binding: DecisionBinding): Promise<void> {
    const token = binding.request.token;
    if (this.bindings.has(token)) return;
    const now = Date.now();
    for (const [key, each] of this.bindings)
      if (each.expiresAt <= now) {
        this.bindings.delete(key);
        this.used.delete(key);
      }
    this.bindings.set(token, binding);
    while (this.bindings.size > MAX_BINDINGS) {
      const oldest = this.bindings.keys().next().value as string;
      this.bindings.delete(oldest);
      this.used.delete(oldest);
    }
  }

  /** Implements `DecisionStore.get`, documented there. */
  async get(token: string): Promise<DecisionBinding | undefined> {
    return this.bindings.get(token);
  }

  /** Implements `DecisionStore.claim`, documented there. */
  async claim(token: string): Promise<boolean> {
    if (!this.bindings.has(token) || this.used.has(token)) return false;
    this.used.add(token);
    return true;
  }

  /** Implements `DecisionStore.isUsed`, documented there. */
  async isUsed(token: string): Promise<boolean> {
    return this.used.has(token);
  }

  /** Implements `DecisionStore.forThread`, documented there. */
  async forThread(threadId: string): Promise<readonly DecisionBinding[]> {
    return [...this.bindings.values()].filter(
      (each) => each.threadId === threadId && !this.used.has(each.request.token),
    );
  }

  /** Implements `DecisionStore.forget`, documented there. */
  async forget(threadId: string): Promise<void> {
    for (const [token, each] of this.bindings)
      if (each.threadId === threadId) {
        this.bindings.delete(token);
        this.used.delete(token);
      }
  }
}
