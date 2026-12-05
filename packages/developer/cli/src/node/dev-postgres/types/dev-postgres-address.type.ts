/**
 * Stackra file contract:
 * Purpose: `DevPostgresAddress`, what `devPostgresDatabaseUrl` answers for a member whose live `stackra dev` runs in
 *          the `--postgres` mode: the member database's address on that server (password included, for the runner's
 *          environment only), or the one line saying why there is none.
 * Boundary: a type only; `url` is never printed (print it through `redactDatabaseUrl`), `refusal` never holds a
 *           password.
 * Runtime: node
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3294 (question 10).
 */

/** The member database's address on the `--postgres` server, or why there is none. */
export type DevPostgresAddress =
  | {
      /** The address, password included. */
      readonly url: string;
    }
  | {
      /** The one line to print instead, with no password. */
      readonly refusal: string;
    };
