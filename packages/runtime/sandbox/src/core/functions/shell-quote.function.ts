/**
 * Stackra file contract:
 * Purpose: `shellQuote(argv)`, an argument vector as one POSIX shell line in which every word is single-quoted, for the
 *          `SandboxHost` drivers whose provider takes a command string (Daytona, Cloudflare Containers) instead of an
 *          argument vector.
 * Boundary: pure. Every word is quoted, so nothing in it is expanded, split or globbed by the sandbox's shell; a single
 *           quote inside a word is closed, escaped and reopened. The empty vector is the empty line.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 2: exec takes an argument vector).
 */

/**
 * The shell line that runs exactly `argv`.
 *
 * @example
 * shellQuote(["echo", "it's", "$HOME"]); // "'echo' 'it'\''s' '$HOME'"
 */
export function shellQuote(argv: readonly string[]): string {
  return argv.map((word) => `'${word.replaceAll("'", `'\\''`)}'`).join(" ");
}
