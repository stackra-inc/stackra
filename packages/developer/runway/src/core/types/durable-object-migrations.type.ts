/**
 * Stackra file contract:
 * Purpose: `DurableObjectMigrations`, what `durableObjectMigrationsOf` answers: the wrangler `migrations` of a generated
 *          Workers service in the order wrangler applies them, and the classes the deploy creates.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 4); ADR 0519 (decision 3).
 */

/** The migrations of one generated service and the classes not live yet. */
export interface DurableObjectMigrations {
  /** The migrations in the order wrangler applies them. */
  readonly migrations: readonly {
    readonly tag: string;
    readonly new_sqlite_classes: readonly string[];
  }[];

  /** The classes the deploy creates: when any, the provider deploys at 100% (`wrangler deploy`). */
  readonly pending: readonly string[];
}
