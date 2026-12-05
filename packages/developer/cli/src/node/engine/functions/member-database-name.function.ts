/**
 * Stackra file contract:
 * Purpose: `memberDatabaseName(cwd)`, the name of a service member's own database, read from the `database.ts` gen
 *          wrote under the member's generated service folder (`new SQLDatabase("<name>"`), or undefined when gen wrote
 *          no database (or has not run). `engineDatabaseUrl` asks the engine for that name's address, and
 *          `devPostgresDatabaseUrl` derives the database the engine made for it on a `--postgres` server.
 * Boundary: reads generated files only; one member is one service, so the first folder (in name order) with a
 *           declaration is the member's database.
 * Runtime: node
 * Governing contract: STA-3299 (`stackra db` finds the dev database by itself); STA-3294 (question 10).
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { ENCORE_SERVICES_DIR } from "@stackra/gen";

/** The database declaration gen writes: `new SQLDatabase("<name>", {`, the name as a JSON string. */
const DECLARATION = /new SQLDatabase\(("(?:[^"\\]|\\.)*")/;

/**
 * The name of the member's own database, from the generated declaration.
 *
 * @param cwd - the member root, which holds the generated service folder.
 * @returns the database name, or undefined when gen wrote no database (or has not run).
 * @example
 * memberDatabaseName("/repo/services/shop"); // "shop"
 */
export function memberDatabaseName(cwd: string): string | undefined {
  const services = join(cwd, ENCORE_SERVICES_DIR);
  if (!existsSync(services)) return undefined;
  for (const folder of readdirSync(services).toSorted()) {
    const file = join(services, folder, "database.ts");
    if (!existsSync(file)) continue;
    const literal = DECLARATION.exec(readFileSync(file, "utf8"))?.[1];
    if (literal === undefined) continue;
    const name = JSON.parse(literal) as unknown;
    if (typeof name === "string" && name !== "") return name;
  }
  return undefined;
}
