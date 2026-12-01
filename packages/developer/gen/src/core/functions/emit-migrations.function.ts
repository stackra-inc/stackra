/**
 * Stackra file contract:
 * Purpose: `emitMigrations`, the migration target: one `.stackra/migrations/<seq>_<module>_<NNNN>_<stem>.up.sql` per
 *          compiled step, in the order `orderMigrations` gives, with its `.down.sql` inverse when the step has one. A
 *          migration of several steps numbers them `_1`, `_2`, … (`migrationStepNames`) so the runner reverts them as
 *          one batch. A step the
 *          runner must not wrap in a transaction opens with `-- stackra:transactional=false`. An adopted unit (one file
 *          of an applied raw-SQL history, STA-2936) is written byte for byte under its own name, with its `.down.sql`
 *          when it has one, and gets no header: a database already recorded it as it is.
 * Boundary: pure: ordered units in, files out. The sequence is global and dense from 0001, so the file names change
 *           when a migration is inserted before others; that only happens before the migration is applied anywhere
 *           (ADR 0159: an applied migration is frozen). `readMigrationFiles` (@stackra/database/node) reads this layout.
 * Runtime: isomorphic
 * Governing contract: ADR 0159 (decision 2 as amended 2026-10-24: the `N_name.up.sql` numbering and the
 *                     non-transactional header; amendment of 2026-11-30: an adopted history); STA-2936.
 */
import { GENERATED_NOTICE } from "#core/constants/generated-notice.constant";
import { MIGRATIONS_DIR } from "#core/constants/migrations-dir.constant";
import { migrationStepNames } from "#core/functions/migration-step-names.function";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MigrationUnit } from "#core/types/migration-unit.type";

/** The header the runner reads to apply a step outside a transaction. */
const NON_TRANSACTIONAL = "-- stackra:transactional=false";

/** The SQL text of a list of statements, each ended by `;`. */
const body = (statements: readonly string[]): string =>
  statements.map((statement) => `${statement};\n`).join("");

/**
 * The SQL files of `ordered`.
 *
 * @example
 * emitMigrations(orderMigrations(units).ordered)[0]?.path;
 * // ".stackra/migrations/0001_search_0001_create_text_functions.up.sql"
 */
export function emitMigrations(ordered: readonly MigrationUnit[]): GeneratedFile[] {
  const files: GeneratedFile[] = [];
  const names = migrationStepNames(ordered);
  for (const [position, unit] of ordered.entries()) {
    if (unit.adopted !== undefined) {
      const { name, up, down } = unit.adopted;
      files.push({ path: `${MIGRATIONS_DIR}/${name}.up.sql`, content: up });
      if (down !== undefined)
        files.push({ path: `${MIGRATIONS_DIR}/${name}.down.sql`, content: down });
      continue;
    }
    for (const [index, step] of unit.steps.entries()) {
      const name = names[position]?.[index] ?? "";
      const notice = `-- ${GENERATED_NOTICE}; from ${unit.id} (${unit.file})\n`;
      const header = step.transactional ? notice : `${NON_TRANSACTIONAL}\n${notice}`;
      files.push({ path: `${MIGRATIONS_DIR}/${name}.up.sql`, content: header + body(step.sql) });
      if (step.inverse !== false)
        files.push({
          path: `${MIGRATIONS_DIR}/${name}.down.sql`,
          content: header + body(step.inverse),
        });
    }
  }
  return files;
}
