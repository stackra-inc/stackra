/**
 * Stackra file contract:
 * Purpose: `isRootHelp(args)`, whether a `stackra` command line asks for the root help page and nothing else: no
 *          words, `--help`, `-h` or `help` alone, or one of those three with `--all` (every command, not only the ones
 *          the workspace uses). Any other word (a command, `--json`, `--version`, `--ansi`) leaves the line to the
 *          console, which routes it as before.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 (the grouped root help); item A28 (help never starts a command);
 *                     STA-2872 (`--all`).
 */

/** The lines that mean "show me the commands". */
const ROOT_HELP = new Set(["--help", "-h", "help"]);

/** The flag that lists every command, whatever the workspace uses. */
const ALL = "--all";

/**
 * Whether `args` asks for the root help page.
 *
 * @param args - the command line without the program name.
 * @example
 * isRootHelp(["--help"]); // true
 * isRootHelp(["help", "--all"]); // true: the page with every command
 * isRootHelp(["--help", "--json"]); // false: the console writes the JSON list
 */
export function isRootHelp(args: readonly string[]): boolean {
  if (args.length === 0) return true;
  const words = args.filter((word) => word !== ALL);
  // `--all` once beside one help word; `--all` alone or twice is not a help line.
  return args.length - words.length <= 1 && words.length === 1 && ROOT_HELP.has(words[0] ?? "");
}
