/**
 * Stackra file contract:
 * Purpose: `InvocationConnectionGate`, the connection gate the isolate's MikroORM driver is registered with
 *          (`CONNECTION_GATES`): every `hold` and `snapshot` goes to the running invocation's own gate, because each
 *          invocation has its own connections and so its own places to count.
 * Boundary: holds no places itself; the base gate it extends is a one-place stand-in that is never asked. Outside an
 *           invocation `current` throws, as any query there would.
 * Runtime: worker
 * Governing contract: ADR 0473 (the 2026-11-26 note: the gate, STA-1716); ADR 0542 (decision 3).
 */
import { ConnectionGate } from "#core/values/connection-gate.value";

/**
 * Routes admission to the running invocation's gate.
 *
 * @example
 * CONNECTION_GATES.set(orm.em.getDriver(), new InvocationConnectionGate(() => requireInvocation().gate));
 */
export class InvocationConnectionGate extends ConnectionGate {
  /** The running invocation's gate; throws outside an invocation. */
  private readonly current: () => ConnectionGate;

  /**
   * @param current - answers the running invocation's gate, or throws when no invocation runs.
   */
  constructor(current: () => ConnectionGate) {
    // a one-place stand-in: every call below goes to the invocation's own gate
    super(1, 1);
    this.current = current;
  }

  /**
   * Runs `work` once the running invocation's gate admits it.
   *
   * @throws Error when no invocation runs (from `current`).
   * @throws RangeError or ConnectionPoolExhaustedError from the invocation's gate.
   */
  override hold<T>(work: () => Promise<T>): Promise<T> {
    return this.current().hold(work);
  }

  /** The running invocation's places held and waiting. */
  override snapshot(): { readonly held: readonly number[]; readonly waiting: number } {
    return this.current().snapshot();
  }
}
