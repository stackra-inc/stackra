/**
 * Stackra file contract:
 * Purpose: `DevDatabaseAddress`, what `devDatabaseAddress` answers for a `stackra db` command: either the address was
 *          found (the one line naming its source, when there is one to print, and the variables the command's
 *          database runner gets), or it was not (the one line that says how to fix it).
 * Boundary: a type only. The `line` never holds a password (`redactDatabaseUrl`); `env` does, and goes only to the
 *           runner, never to output.
 * Runtime: node
 * Governing contract: ADR 0305 (rules 10 and 12: declarations in their own file); STA-3299.
 */

/** The dev database address of a `stackra db` command, or why there is none. */
export type DevDatabaseAddress =
  | {
      /** An address was found, or the command needs none from here (not `dev`). */
      readonly found: true;
      /** The one line naming the source, with the password redacted; undefined outside `dev`. */
      readonly line: string | undefined;
      /** The variables the runner gets (`DATABASE_URL`); empty when the shell's own variable already holds it. */
      readonly env: Readonly<Record<string, string>>;
    }
  | {
      /** No address: no variable, no facts entry and no running engine. */
      readonly found: false;
      /** The one line that says to start `stackra dev` or set the variable. */
      readonly line: string;
    };
