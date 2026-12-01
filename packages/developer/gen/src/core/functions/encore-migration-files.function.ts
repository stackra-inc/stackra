/**
 * Stackra file contract:
 * Purpose: `encoreMigrationFiles(files, folder, adopted)`, the Encore copy of a service's compiled migration stream:
 *          each `.stackra/migrations` file under `<folder>/migrations/`, since Encore reads migrations only from a
 *          local folder. A compiled file goes through `encoreMigrationSql`, which turns an online step into the
 *          plain form Encore's one transaction per file can run; a file of an adopted history (STA-2936) is copied as
 *          it is, since a database already applied it byte for byte.
 * Boundary: pure: the compiled files in, their copies out.
 * Runtime: isomorphic
 * Governing contract: ADR 0159 (amendments of 2026-11-10: the Encore copy, and 2026-11-30: an adopted history);
 *                     ADR 0091 (decision 2: gen emits the whole Encore app); STA-2936.
 */
import { MIGRATIONS_DIR } from "#core/constants/migrations-dir.constant";
import { encoreMigrationSql } from "#core/functions/encore-migration-sql.function";
import type { GeneratedFile } from "#core/types/generated-file.type";

/**
 * The Encore copies of `files`.
 *
 * @param files - the `.stackra/migrations` files `compileMigrations` returned.
 * @param folder - the service's Encore folder (`encoreServiceFolder`).
 * @param adopted - the paths among `files` of an adopted history, copied unchanged.
 * @example
 * encoreMigrationFiles(files, "stackra-encore/people", [".stackra/migrations/1_people.up.sql"])[0]?.path;
 * // "stackra-encore/people/migrations/1_people.up.sql"
 */
export function encoreMigrationFiles(
  files: readonly GeneratedFile[],
  folder: string,
  adopted: readonly string[] = [],
): GeneratedFile[] {
  return files
    .filter((file) => file.path.startsWith(`${MIGRATIONS_DIR}/`))
    .map((file) => ({
      ...file,
      path: `${folder}/migrations/${file.path.slice(MIGRATIONS_DIR.length + 1)}`,
      content: adopted.includes(file.path) ? file.content : encoreMigrationSql(file.content),
    }));
}
