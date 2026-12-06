/**
 * Stackra file contract:
 * Purpose: `WorkerSecretRef`, one secret the Workers service runtime reads at boot from a Secrets Store binding: the
 *          env name the config layer reads (`STACKRA_EDGE_SIGNING_KEYS`) and the binding that holds it.
 * Boundary: a type only. A Worker secret (a plain string binding) needs no ref: `bootApp` reads it from the bindings
 *           as it reads any env value. A Secrets Store binding is an object with an async `get()`, so it is resolved
 *           once per isolate before boot. Values never reach a log.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 1, consequences: Secrets Store or Worker secrets); ADR 0173 (secrets by name).
 */

/** A secret read from a Secrets Store binding. */
export interface WorkerSecretRef {
  /** The env name the config layer reads (`@Secret("NAME")`). */
  readonly name: string;

  /** The Secrets Store binding (`secrets_store_secrets[].binding`) that holds it. */
  readonly binding: string;
}
