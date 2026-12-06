/**
 * Stackra file contract:
 * Purpose: `WranglerBindings`, the wrangler config blocks `renderWorkerBindings` writes for a generated Workers
 *          service, in wrangler's own snake_case keys: `main`, `compatibility_flags`, `hyperdrive`, `queues`,
 *          `r2_buckets`, `kv_namespaces`, `durable_objects` with its `migrations`, `triggers`, `secrets_store_secrets`,
 *          `version_metadata` and `placement`.
 * Boundary: a type only. Ids appear as resolved values from the job environment, never committed: the rendered file is
 *           written for the upload and restored after it, as `apply` does today.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 2); ADR 0519.
 */

/** The binding blocks of one generated Workers service. */
export interface WranglerBindings {
  readonly main: string;
  readonly compatibility_flags: readonly string[];
  readonly hyperdrive?: readonly { readonly binding: string; readonly id: string }[];
  readonly queues?: {
    readonly producers: readonly { readonly binding: string; readonly queue: string }[];
    readonly consumers: readonly {
      readonly queue: string;
      readonly max_batch_size: number;
      readonly max_batch_timeout: number;
      readonly max_retries: number;
      readonly max_concurrency?: number;
      readonly retry_delay: number;
      readonly dead_letter_queue: string;
    }[];
  };
  readonly r2_buckets?: readonly { readonly binding: string; readonly bucket_name: string }[];
  readonly kv_namespaces?: readonly { readonly binding: string; readonly id: string }[];
  readonly durable_objects?: {
    readonly bindings: readonly { readonly name: string; readonly class_name: string }[];
  };
  readonly migrations?: readonly {
    readonly tag: string;
    readonly new_sqlite_classes: readonly string[];
  }[];
  readonly triggers?: { readonly crons: readonly string[] };
  readonly secrets_store_secrets?: readonly {
    readonly binding: string;
    readonly store_id: string;
    readonly secret_name: string;
  }[];
  readonly version_metadata: { readonly binding: string };
  readonly placement?: { readonly region: string };
}
