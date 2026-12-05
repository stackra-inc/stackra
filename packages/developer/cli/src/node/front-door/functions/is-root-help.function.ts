/**
 * Stackra file contract:
 * Purpose: `isRootHelp(args)`, whether a `stackra` command line asks for the root help page and nothing else: no
 *          words, `--help`, `-h` or `help` alone. Any other word (a command, `--json`, `--version`, `--ansi`) leaves
 *          the line to the console, which routes it as before.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 (the grouped root help); item A28 (help never starts a command).
 */

/** The lines that mean "show me the commands". */
const ROOT_HELP = new Set(["--help", "-h", "help"]);

/**
 * Whether `args` asks for the root help page.
 *
 * @param args - the command line without the program name.
 * @example
 * isRootHelp(["--help"]); // true
 * isRootHelp(["--help", "--json"]); // false: the console writes the JSON list
 */
export function isRootHelp(args: readonly string[]): boolean {
  return args.length === 0 || (args.length === 1 && ROOT_HELP.has(args[0] ?? ""));
}
