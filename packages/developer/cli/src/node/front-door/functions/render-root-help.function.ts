/**
 * Stackra file contract:
 * Purpose: `renderRootHelp(commands, version, options?)`, the text of `stackra`, `stackra --help` and `stackra help`:
 *          the version, the usage line (tool arguments after `--`), then the commands under the headings of
 *          `ROOT_HELP_GROUPS` (Tasks, Tools, Project) and every other visible command under "More commands", each
 *          with its aliases and one-line description, and the pointer to `stackra help <command>`. A command
 *          `options.unlisted` names (the core repository's checks outside it, what scripts run, a command whose
 *          fit the workspace lacks: `unlistedCommand`) is left off, and a last line counts them and names
 *          `stackra help --all`; `options.all` lists them all.
 * Boundary: pure; it reads each command's declaration and never constructs or runs one. A hidden command is left out,
 *           as the console's own list leaves it out; the one command whose name carries the engine's (`encore:prepare`)
 *           is hidden at its declaration, so no text filter can drop another command by surprise. The A45 help test
 *           checks the page never names the engine and lists which commands are hidden. The full machine-readable
 *           list stays the console's `stackra --help --json`.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 (one front door; the engine leaves the surface, with A1 and step
 *                     8) and item A28 (help never starts a command); ADR 0506; STA-2872 (the list fits the workspace).
 */
import { readCommand } from "@stackra/console";

import { ROOT_HELP_GROUPS } from "#node/front-door/constants/root-help-groups.constant";
import type { CliCommands } from "#node/types/cli-commands.type";

/** One row of the page. */
type Row = { readonly name: string; readonly description: string };

/** What the page leaves out. */
type RootHelpOptions = {
  /** True for a command name the page leaves off (default: none). */
  readonly unlisted?: (name: string) => boolean;

  /** Lists every visible command, `unlisted` ignored (`stackra help --all`). */
  readonly all?: boolean;
};

/** The visible rows of `commands`, by console name (`mcp sync` is `mcp:sync`). */
function rowsOf(commands: CliCommands): Map<string, Row> {
  const rows = new Map<string, Row>();
  for (const command of commands) {
    const structure = readCommand(command);
    if (structure.hidden) continue;
    const aliases = structure.aliases.length > 0 ? `, ${structure.aliases.join(", ")}` : "";
    rows.set(structure.name, {
      name: `${structure.name}${aliases}`,
      description: structure.description,
    });
  }
  return rows;
}

/**
 * The root help page.
 *
 * @param commands - the command classes of this run.
 * @param version - the CLI's version.
 * @param options - `unlisted` (the names to leave off) and `all` (list them anyway).
 * @example
 * io.out(renderRootHelp(COMMANDS, cliVersion(), { unlisted: unlistedCommand(cwd) }));
 */
export function renderRootHelp(
  commands: CliCommands,
  version: string,
  options: RootHelpOptions = {},
): string {
  const visible = rowsOf(commands);
  const unlisted = options.all === true ? undefined : options.unlisted;
  const rows = new Map([...visible].filter(([key]) => unlisted?.(key) !== true));
  const sections: { title: string; rows: Row[] }[] = [];
  const placed = new Set<string>();
  for (const group of ROOT_HELP_GROUPS) {
    const own = group.names.flatMap((name) => {
      const row = rows.get(name);
      if (row === undefined) return [];
      placed.add(name);
      return [row];
    });
    if (own.length > 0) sections.push({ title: group.title, rows: own });
  }
  const more = [...rows.entries()]
    .filter(([key]) => !placed.has(key))
    .map(([, row]) => row)
    .toSorted((a, b) => a.name.localeCompare(b.name));
  if (more.length > 0) sections.push({ title: "More commands", rows: more });
  // One column width for the whole page, so the descriptions line up across headings.
  const width = Math.max(0, ...[...rows.values()].map((row) => row.name.length)) + 2;
  const lines = [
    `Stackra ${version}`,
    "",
    "Usage:",
    "  stackra <command> [options] [-- arguments for the tool]",
  ];
  for (const section of sections) {
    lines.push("", `${section.title}:`);
    for (const row of section.rows) lines.push(`  ${row.name.padEnd(width)}${row.description}`);
  }
  lines.push("", `Run "stackra help <command>" for a command's arguments and options.`);
  // The left-out commands still run; say how many, so nobody takes the page for the whole CLI.
  const left = visible.size - rows.size;
  if (left > 0)
    lines.push(
      `${left} more command${left === 1 ? "" : "s"} for other workspaces and scripts: "stackra help --all" lists every command.`,
    );
  lines.push("");
  return lines.join("\n");
}
