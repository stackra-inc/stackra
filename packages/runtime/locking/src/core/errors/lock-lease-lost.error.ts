/**
 * Stackra file contract:
 * Purpose: `LockLeaseLostError`, the abort reason of the signal `Locks` hands its work when a lease renewal failed or
 *          the store answered that the lease is gone: another holder may now hold the keys.
 * Boundary: a plain `Error`, not a refusal: no caller is answered with it, and as an unknown error the shared
 *           `retryDecision` retries the work that stopped on it. It names the lock keys, never a value the work held.
 * Runtime: isomorphic
 * Governing contract: ADR 0149 (decision 3; 2026-12-09 amendment: the lease-lost signal, STA-3965).
 */

/**
 * The lease of `keys` was lost while its work ran.
 *
 * @example
 * signal.throwIfAborted(); // throws LockLeaseLostError once the lease is gone
 */
export class LockLeaseLostError extends Error {
  /** The keys whose lease was lost, sorted. */
  readonly keys: readonly string[];

  /**
   * @param keys - the keys of the lost lease.
   * @param cause - the renewal's error, when it threw rather than answered `false`.
   */
  constructor(keys: readonly string[], cause?: unknown) {
    super(
      `the lease on ${keys.join(", ")} was lost while its work ran: stop and leave the work for the next holder`,
      cause === undefined ? undefined : { cause },
    );
    this.name = "LockLeaseLostError";
    this.keys = keys;
  }
}
