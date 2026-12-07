/**
 * Stackra file contract:
 * Purpose: `writeSpecRetired(io, command, env)`, what the retired `stackra spec gate` and `stackra spec trace` print:
 *          `SPEC_RETIRED_NOTICE` on stderr and, inside a GitHub Actions job (`GITHUB_ACTIONS=true`), the same text as a
 *          `::warning::` annotation on stdout, so a run that still calls a retired command stays green but shows the
 *          warning on its summary page instead of passing silently (F-13 of the 0.34.0 CLI test matrix).
 * Boundary: writes two lines at most; reads only the environment it is given. The exit code stays the caller's (0).
 * Runtime: node
 * Governing contract: the owner's ruling of 2026-12-04 that Flow and the spec gate are retired (loop 1 amendment, item
 *                     A4: a removed command keeps its old call working for one release); STA-3462.
 */
import type { CommandIo } from "@stackra/console";

import { SPEC_RETIRED_NOTICE } from "#node/constants/spec-retired-notice.constant";

/**
 * Prints the retirement notice of one retired spec command.
 *
 * @param io - the command's streams.
 * @param command - the retired command as typed, such as `spec gate`.
 * @param env - the environment to read `GITHUB_ACTIONS` from (default: this process's).
 * @example
 * writeSpecRetired(io, "spec gate");
 */
export function writeSpecRetired(
  io: Pick<CommandIo, "stdout" | "stderr">,
  command: string,
  env: NodeJS.ProcessEnv = process.env,
): void {
  const notice = SPEC_RETIRED_NOTICE.replace("{command}", command);
  io.stderr.write(`${notice}\n`);
  // GitHub reads workflow commands from stdout; the annotation shows on the run's summary page even when it is green.
  if (env["GITHUB_ACTIONS"] === "true")
    io.stdout.write(`::warning title=stackra ${command} is retired::${notice}\n`);
}
