/**
 * Stackra file contract:
 * Purpose: `MigrationSession`, what `openMigrationSession` hands its callback: the member's compiled files, a way to
 *          run SQL (optionally in one transaction), run one statement with bound values and read its rows, the recorded
 *          `schema_migrations` state and the `schema_migrations_history` ledger.
 * Boundary: a type only, internal to the migration runner (`migrate`, `rollback`). `execute` runs a compiled file's
 *           text as written (several statements, no parameters); a runtime value (a file's name or checksum, the
 *           release) goes through `query`, bound to a `?` placeholder, never into SQL text (ADR 0160).
 * Runtime: node
 * Governing contract: ADR 0159 (decision 3 and the 2026-10-24 note); ADR 0305 (rules 10 to 13); ADR 0160 (runtime SQL
 *                     is parameterised).
 */
import type { MigrationFile } from "#node/types/migration-file.type";

/** What `openMigrationSession` hands its callback. */
export interface MigrationSession {
  /** The member's compiled migration files, in order. */
  readonly files: readonly MigrationFile[];

  /** Runs `sql`; `wrap` puts it in one transaction. */
  readonly execute: (sql: string, wrap: boolean) => Promise<void>;

  /**
   * Runs one statement on its own, `params` bound to its `?` placeholders, and returns its rows (the runner's catalog
   * checks, and its ledger writes that carry a value).
   */
  readonly query: (
    sql: string,
    params?: readonly unknown[],
  ) => Promise<readonly Record<string, unknown>[]>;

  /** Reads the recorded state. */
  readonly state: () => Promise<{ readonly version: number; readonly dirty: boolean }>;

  /** Reads the applied steps' ledger, in version order. */
  readonly history: () => Promise<
    readonly { readonly version: number; readonly name: string; readonly checksum: string }[]
  >;
}
