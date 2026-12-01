/**
 * Stackra file contract:
 * Purpose: `MigrationUnit`, one compiled migration as the migration target orders and writes it: its id, whose it is
 *          (a declared package's or the member's own), the file it came from, the ids it runs after, its compiled
 *          steps (the shape `@stackra/database`'s `compileMigration` returns) and the SHA-256 its lock holds.
 * Boundary: a type only, structural so the pure entry needs no `@stackra/database` import. Filled by
 *           `compileMigrations` (node), read by `orderMigrations` and `emitMigrations`.
 * Runtime: isomorphic
 *           An adopted unit (`adopted`) is one file of an applied raw-SQL history a module adopts (STA-2936): written
 *           byte for byte under its own name, never compiled.
 * Governing contract: ADR 0159 (decisions 1 to 3, as amended 2026-10-23, 2026-10-24 and 2026-11-30); STA-2160 (the
 *                     lock); STA-2936 (the adopted history).
 */

/** One compiled migration. */
export interface MigrationUnit {
  /** `<module>.<NNNN>_<snake stem>` (`search.0001_create_text_functions`). */
  readonly id: string;

  /** `package` for a declared package's migration, `member` for the member's own; packages sort first on a tie. */
  readonly owner: "package" | "member";

  /** The file it was compiled from, for refusals. */
  readonly file: string;

  /** The migration ids, of any member, it declared it needs first (`Migration({ after })`). */
  readonly after: readonly string[];

  /** The module keys whose migrations must all run first: module dependencies and the owners of the macros it calls. */
  readonly needs?: readonly string[];

  /** The compiled steps in apply order. */
  readonly steps: readonly {
    readonly sql: readonly string[];
    readonly transactional: boolean;
    readonly inverse: readonly string[] | false;
  }[];

  /** The SHA-256 of its `after` ids and steps (`migrationSha256`), set by `compileMigrations` for the lock. */
  readonly sha256?: string;

  /**
   * Set when the unit is one file of an applied raw-SQL history (`src/modules/<key>/database/applied/`, STA-2936):
   * its file name without `.up.sql` (`12_people_search`), the version a database recorded for it, and its texts,
   * which the compiled stream reproduces byte for byte. Its `steps` are the up text's statements, for the
   * classification and the append-only check only.
   */
  readonly adopted?: {
    readonly name: string;
    readonly version: number;
    readonly up: string;
    readonly down?: string;
  };
}
