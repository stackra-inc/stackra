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
  /** The Worker module wrangler bundles: the generated entry. */
  readonly main: string;

  /** The compatibility flags (`nodejs_compat` among them). */
  readonly compatibility_flags: readonly string[];

  /** The Hyperdrive binding of the service database, with its per-environment id. */
  readonly hyperdrive?: readonly { readonly binding: string; readonly id: string }[];

  /** Every queue's producer, and a consumer with its limits and dead letter queue for each consumed one. */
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

  /** The R2 buckets the selected drivers read, by binding. */
  readonly r2_buckets?: readonly { readonly binding: string; readonly bucket_name: string }[];

  /** The KV namespaces the selected drivers read, by binding. */
  readonly kv_namespaces?: readonly { readonly binding: string; readonly id: string }[];

  /** The Durable Object bindings and the classes they run. */
  readonly durable_objects?: {
    readonly bindings: readonly { readonly name: string; readonly class_name: string }[];
  };

  /** The Durable Object migrations, each tag adding SQLite-backed classes. */
  readonly migrations?: readonly {
    readonly tag: string;
    readonly new_sqlite_classes: readonly string[];
  }[];

  /** The Cron Triggers of the service's plan. */
  readonly triggers?: { readonly crons: readonly string[] };

  /** The secrets read from the Secrets Store, each by store id and secret name. */
  readonly secrets_store_secrets?: readonly {
    readonly binding: string;
    readonly store_id: string;
    readonly secret_name: string;
  }[];

  /** The `version_metadata` binding the version route and header read. */
  readonly version_metadata: { readonly binding: string };

  /** Where the Worker runs, when the environment pins a region. */
  readonly placement?: { readonly region: string };
}
