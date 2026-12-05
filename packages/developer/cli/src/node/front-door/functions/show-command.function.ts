/**
 * Stackra file contract:
 * Purpose: `showCommand(command, args)`, the line a front-door command prints before it starts a program: `$ ` and the
 *          program with its arguments, each argument bare when it is plain and in double quotes otherwise, so the
 *          line can be pasted into a shell and run as it is.
 * Boundary: pure; it never runs anything.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 rule 2 ("every wrapper prints the real command it runs").
 */

/** An argument a POSIX shell reads as one word with no quoting. */
const PLAIN = /^[\w./:=@,+-]+$/u;

/**
 * The printed form of one program run.
 *
 * @param command - the program as it is started.
 * @param args - its arguments.
 * @example
 * showCommand("oxfmt", ["--check", "."]); // "$ oxfmt --check ."
 */
export function showCommand(command: string, args: readonly string[]): string {
  // JSON quoting escapes `"` and `\`, which is what a double-quoted shell word needs for the arguments tasks use.
  return `$ ${[command, ...args].map((part) => (PLAIN.test(part) ? part : JSON.stringify(part))).join(" ")}`;
}
