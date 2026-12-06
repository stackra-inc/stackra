/**
 * Stackra file contract:
 * Purpose: `WorkerResourceBinding`, one row of `WORKER_RESOURCE_BINDINGS`: which facts list a binding goes to, the config
 *          field and driver name that select the driver reading it, and the config field naming the binding with its
 *          default.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 2 and 3).
 */

/** One binding-backed Workers driver and where its binding name lives. */
export interface WorkerResourceBinding {
  /** Which facts list the binding goes to. */
  readonly facts: "database" | "buckets" | "kv";
  /** The config key and field whose value selects the driver (`database.driver`). */
  readonly selectedBy: string;
  /** The driver name that reads the binding (`hyperdrive`). */
  readonly driver: string;
  /** The config key and field holding the binding name, and its default. */
  readonly binding: { readonly field: string; readonly fallback: string };
}
