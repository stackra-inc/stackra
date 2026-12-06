/**
 * Stackra file contract:
 * Purpose: `HeldLock`, one holder in the lock conformance suite: the lease its acquire got (or `undefined` when the
 *          keys were busy) and `end`, which releases the lease and closes the holder's `within`.
 * Boundary: a type only, in the `./testing` entry. A holder keeps its `within` open until `end`, so a driver whose
 *           locks live as long as a transaction (Postgres) holds them exactly as long as the holder does.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan).
 */
import type { LockLease } from "#contracts/index";

/** One holder of a lock attempt. */
export interface HeldLock {
  /** The lease the attempt got, or `undefined` when a key was busy. */
  readonly lease: LockLease | undefined;

  /** Releases the lease (when there is one) and ends the holder's `within`; calling it again waits for the same end. */
  readonly end: () => Promise<void>;
}
