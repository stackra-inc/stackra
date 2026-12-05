/**
 * Stackra file contract:
 * Purpose: `factsDatabaseUrl(cwd)`, the dev database address the dev facts file holds: the `url` of the `postgres`
 *          entry under `infra` in the `.stackra/dev/ports.json` that `stackra dev` wrote at the workspace root around
 *          `cwd`, only when it points at this machine (`localhost`, `127.0.0.1`, `::1`); otherwise undefined.
 * Boundary: reads one file (`devFactsOf`) and never writes; never prints the address. Today `stackra dev` leaves
 *           Encore's own Postgres out of the facts (`writeDevFacts`: "Encore's own Postgres has no address here"), so
 *           this answers only for a facts file that carries a `postgres` entry (a dev Postgres the runway runs
 *           itself). The file is never removed and could come with a cloned repository, so an address on another host
 *           is ignored: a dev command never connects off this machine on the file's word alone.
 * Runtime: node
 * Governing contract: STA-3299 (`stackra db` finds the dev database by itself; review L1); ADR 0296 (decision 1).
 */
import { devFactsOf } from "#node/functions/dev-facts-of.function";

/** The infra entry a dev Postgres takes in the facts: the runway's own block name for it. */
const POSTGRES_ENTRY = "postgres";

/** The host names that mean this machine; URL parsing keeps IPv6 in brackets. */
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Whether `url` names a database on this machine.
 *
 * @param url - the address from the facts file.
 * @returns true for a loopback host; false for any other host or an address that does not parse.
 */
function isLoopback(url: string): boolean {
  try {
    return LOOPBACK.has(new URL(url).hostname);
  } catch {
    return false;
  }
}

/**
 * The dev database address in the facts file.
 *
 * @param cwd - the member folder the command runs in; the facts are found at its workspace root.
 * @returns the address, or undefined when the facts hold none on this machine.
 * @example
 * factsDatabaseUrl("/repo/services/shop"); // "postgres://127.0.0.1:5432/shop", or undefined
 */
export function factsDatabaseUrl(cwd: string): string | undefined {
  const url = devFactsOf(cwd)?.infra?.[POSTGRES_ENTRY]?.url;
  return typeof url === "string" && url !== "" && isLoopback(url) ? url : undefined;
}
