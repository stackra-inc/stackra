/**
 * Stackra file contract:
 * Purpose: `nextMigrationNumber(folder)`, the four-digit number of a module's next migration: one more than the highest
 *          `NNNN-<name>.migration.ts` already in its `database/migrations/` folder, `0001` for the first (migrations
 *          are numbered per module; a wrong number is `migration_numbering`).
 * Boundary: reads one folder listing; a missing folder means no migration yet.
 * Runtime: node
 * Governing contract: ADR 0159 (migrations, numbered per module); STA-3294 question 7.
 */
import { lstatSync, readdirSync } from "node:fs";

/**
 * The next number, zero-padded to four digits.
 *
 * @param folder - the module's `database/migrations` folder.
 * @example
 * nextMigrationNumber("/repo/services/example/src/modules/notes/database/migrations"); // "0002"
 */
export function nextMigrationNumber(folder: string): string {
  const numbers = lstatSync(folder, { throwIfNoEntry: false })?.isDirectory()
    ? readdirSync(folder)
        .map((name) => /^(\d{4})-[^/]*\.migration\.ts$/.exec(name)?.[1])
        .filter((number): number is string => number !== undefined)
        .map(Number)
    : [];
  return String(Math.max(0, ...numbers) + 1).padStart(4, "0");
}
