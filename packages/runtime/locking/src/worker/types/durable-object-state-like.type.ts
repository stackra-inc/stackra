/**
 * Stackra file contract:
 * Purpose: `DurableObjectStateLike`, the state of one Durable Object as @stackra/locking reads it: the transactional
 *          storage a `LockObject` keeps its leases and fencing tokens in.
 * Boundary: a type only, structurally a subset of the runtime's own `DurableObjectState`, so this package needs no
 *           Workers type package.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5).
 */

/** The state of one Durable Object. */
export interface DurableObjectStateLike {
  /** The object's transactional storage. */
  readonly storage: {
    readonly get: <T>(key: string) => Promise<T | undefined>;
    readonly put: (key: string, value: unknown) => Promise<void>;
    readonly delete: (key: string) => Promise<boolean>;
    readonly transaction: <T>(
      work: (txn: DurableObjectStateLike["storage"]) => Promise<T>,
    ) => Promise<T>;
  };
}
