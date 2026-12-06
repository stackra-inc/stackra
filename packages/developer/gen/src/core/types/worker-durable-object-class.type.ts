/**
 * Stackra file contract:
 * Purpose: `WorkerDurableObjectClass`, one row of `WORKER_DURABLE_OBJECT_CLASSES`: the config field and driver name that
 *          select a Durable Object class, the class and the module that exports it, and the config field naming its
 *          binding with the fallback.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 4 and 5).
 */

/** One Durable Object class and what selects it. */
export interface WorkerDurableObjectClass {
  /** The config key and field whose value selects the driver (`locking.driver`). */
  readonly selectedBy: string;
  /** The driver name that needs the class (`durable_object`). */
  readonly driver: string;
  /** The exported class name the entry re-exports and wrangler binds (`class_name`). */
  readonly className: string;
  /** The module that exports it. */
  readonly from: string;
  /** The config key and field holding the binding name (`locking.durableObject.binding`), and its default. */
  readonly binding: { readonly field: string; readonly fallback: string };
}
