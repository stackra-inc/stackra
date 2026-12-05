/**
 * Stackra file contract:
 * Purpose: `RecordHandles`, one thread's table of record handles: `handleFor` gives a record id its `r1`, `r2` …
 *          handle (the same id, the same handle), and `idOf` maps a handle back to the id the server read.
 * Boundary: a type only. The client and the model see handles; only the server, for the thread's owner, maps one back.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); the approved kit plan, section 4.3, rule 4.
 */

/** A thread's record handles. */
export interface RecordHandles {
  /** The handle of `id`, made on first use; `undefined` once the table is full (9,999 handles). */
  readonly handleFor: (id: string) => string | undefined;

  /** The id a handle stands for, `undefined` for a handle this table never gave. */
  readonly idOf: (handle: string) => string | undefined;
}
