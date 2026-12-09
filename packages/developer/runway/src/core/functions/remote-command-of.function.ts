/**
 * Stackra file contract:
 * Purpose: `remoteCommandOf(program, args, options)`, the one shell line a Compose deploy has its host run over SSH for
 *          one program call (STA-3273): it first reads each named variable from one line of its standard input and
 *          exports it, so a value the call needs (the migration role's password of an `up`) reaches the program's
 *          environment and is never an argument the host's process list or its SSH log could show; then it changes to
 *          the folder, when one is given, and runs the program with its arguments, each one shell word
 *          (`shellWordOf`).
 * Boundary: pure; text only, for a POSIX login shell. The caller writes the values to the call's standard input, one
 *           line each, in the order of `variables`. Throws `RunwayUnresolvedError` for a variable name that is not an
 *           upper-case name.
 * Runtime: isomorphic
 * Governing contract: ADR 0173 (no secret is an argument); ADR 0352 (decision 3); STA-3273.
 */
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { shellWordOf } from "#core/functions/shell-word-of.function";

/** A variable name the line may read and export. */
const VARIABLE = /^[A-Z_][A-Z0-9_]*$/;

/**
 * The shell line that runs `program args` on the host.
 *
 * @param program - the program the host runs (`docker`).
 * @param args - its arguments, as given.
 * @param options - the folder to run it in, and the variables it reads from its standard input first.
 * @throws RunwayUnresolvedError when a variable is not an upper-case name.
 * @example
 * remoteCommandOf("docker", ["compose", "up"], { cwd: "/srv/stackra/acme/deploy/compose/production", variables: ["STACKRA_DB_MIGRATOR_PASSWORD"] });
 * // "IFS= read -r STACKRA_DB_MIGRATOR_PASSWORD && export STACKRA_DB_MIGRATOR_PASSWORD && cd /srv/… && exec docker compose up"
 */
export function remoteCommandOf(
  program: string,
  args: readonly string[],
  options: { readonly cwd?: string | undefined; readonly variables?: readonly string[] } = {},
): string {
  const parts: string[] = [];
  for (const name of options.variables ?? []) {
    if (!VARIABLE.test(name))
      throw new RunwayUnresolvedError(`${name} is not a variable name a host command can read`);
    parts.push(`IFS= read -r ${name} && export ${name}`);
  }
  if (options.cwd !== undefined) parts.push(`cd ${shellWordOf(options.cwd)}`);
  parts.push(`exec ${[program, ...args].map((word) => shellWordOf(word)).join(" ")}`);
  return parts.join(" && ");
}
