/**
 * Stackra file contract:
 * Purpose: `LockObjectReply`, what a `LockObject` answers to a well-formed request: whether it did what was asked and,
 *          for an `acquire` it granted, the fencing token (final with `commit`, provisional without).
 * Boundary: a type only, plain JSON. Internal to the `./worker` entry. A malformed request gets a 400 with an `error`
 *           text instead, which the driver turns into a thrown `Error`.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5); ADR 0149 (decision 3).
 */

/** The answer to one request. */
export interface LockObjectReply {
  /** `true` when every key was taken, committed, renewed or released as asked; `false` when any was not. */
  readonly ok: boolean;

  /** The fencing token of a granted `acquire`. */
  readonly token?: number;
}
