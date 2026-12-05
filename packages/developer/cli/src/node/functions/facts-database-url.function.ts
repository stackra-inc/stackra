/**
 * Stackra file contract:
 * Purpose: `factsDatabaseUrl(cwd)`, the dev database address the dev facts file holds: the `url` of the `postgres`
 *          entry under `infra` in the `.stackra/dev/ports.json` that `stackra dev` wrote at the workspace root around
 *          `cwd`, or undefined when there is no file, no such entry, or the file cannot be read.
 * Boundary: reads one file and never writes; never prints the address. Today `stackra dev` leaves Encore's own
 *           Postgres out of the facts (`writeDevFacts`: "Encore's own Postgres has no address here"), so this answers
 *           only for a facts file that does carry a `postgres` entry (a dev Postgres the runway runs itself); the
 *           running engine is the other source `devDatabaseAddress` asks. A broken file reads as no file, as the
 *           gateway port does in `resolveTool`, since `stackra dev` checked it before it wrote it.
 * Runtime: node
 * Governing contract: STA-3299 (`stackra db` finds the dev database by itself); ADR 0296 (decision 1: the dev facts).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

// The same path `resolveTool` reads the gateway port from, so both readers find the one file `stackra dev` wrote.
import { DEV_FACTS_FILE } from "#node/constants/dev-facts-file.constant";
import { workspaceRoot } from "#node/functions/workspace-root.function";

/** The infra entry a dev Postgres takes in the facts: the runway's own block name for it. */
const POSTGRES_ENTRY = "postgres";

/**
 * The dev database address in the facts file.
 *
 * @param cwd - the member folder the command runs in; the facts are found at its workspace root.
 * @returns the address, or undefined when the facts hold none.
 * @example
 * factsDatabaseUrl("/repo/services/shop"); // "postgres://127.0.0.1:5432/shop", or undefined
 */
export function factsDatabaseUrl(cwd: string): string | undefined {
  const file = join(workspaceRoot(cwd), DEV_FACTS_FILE);
  if (!existsSync(file)) return undefined;
  try {
    const facts = JSON.parse(readFileSync(file, "utf8")) as {
      readonly infra?: Readonly<Record<string, { readonly url?: unknown } | undefined>>;
    };
    const url = facts.infra?.[POSTGRES_ENTRY]?.url;
    return typeof url === "string" && url !== "" ? url : undefined;
  } catch {
    // A file broken since `stackra dev` checked it holds no address; the engine is asked next.
    return undefined;
  }
}
