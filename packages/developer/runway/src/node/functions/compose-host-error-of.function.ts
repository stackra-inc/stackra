/**
 * Stackra file contract:
 * Purpose: `composeHostErrorOf(what, destination, error)`, the error of a step a Compose deploy ran on its host over SSH
 *          (STA-3273): it names the step and the host, and carries what the host printed on standard error, so the
 *          deploy log says `docker compose failed on deploy@203.0.113.10: …` instead of naming `ssh` and its first
 *          option. SSH's own exit code 255 (no connection, no sign-in, a host key that is not the pinned one) is named as
 *          such.
 * Boundary: pure over the error a runner threw (`runProgram` puts the exit code and standard error on its `cause`);
 *           what it carries is the host's standard error, never the step's standard input, which may hold a value.
 * Runtime: node
 * Governing contract: ADR 0352 (decision 3); ADR 0173; STA-3273.
 */

/** What SSH exits with when it cannot connect, sign in or trust the host. */
const SSH_FAILED = 255;

/**
 * The error of `what` on `destination`.
 *
 * @param what - the step (`docker compose`, `sending the build folder`).
 * @param destination - `<user>@<address>`.
 * @param error - what the runner threw.
 * @example
 * composeHostErrorOf("docker compose", "deploy@203.0.113.10", error).message;
 * // "docker compose failed on deploy@203.0.113.10: no such service: app"
 */
export function composeHostErrorOf(what: string, destination: string, error: unknown): Error {
  const cause = (error as { cause?: { code?: unknown; stderr?: unknown } } | null)?.cause;
  const stderr = typeof cause?.stderr === "string" ? cause.stderr.trim() : "";
  const detail = stderr === "" ? (error instanceof Error ? error.message : String(error)) : stderr;
  if (cause?.code === SSH_FAILED)
    return new Error(
      `${what} could not reach ${destination} over SSH (check its address, the deploy key in the SSH agent and the pinned host key): ${detail}`,
      { cause: error },
    );
  return new Error(`${what} failed on ${destination}: ${detail}`, { cause: error });
}
