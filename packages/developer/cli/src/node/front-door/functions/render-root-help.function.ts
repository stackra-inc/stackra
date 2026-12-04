/**
 * Stackra file contract:
 * Purpose: `renderRootHelp(commands, version)`, the text of `stackra`, `stackra --help` and `stackra help`: the version,
 *          the usage line (tool arguments after `--`), then the commands under the headings of `ROOT_HELP_GROUPS`
 *          (Tasks, Tools, Project) and every other visible command under "More commands", each with its aliases and
 *          one-line description, and the pointer to `stackra help <command>`.
 * Boundary: pure; it reads each command's declaration and never constructs or runs one. A hidden command is left out,
 *           as the console's own list leaves it out; the one command whose name carries the engine's (`encore:prepare`)
 *           is hidden at its declaration, so no text filter can drop another command by surprise. The A45 help test
 *           checks the page never names the engine and lists which commands are hidden. The full machine-readable
 *           list stays the console's `stackra --help --json`.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 (one front door; the engine leaves the surface, with A1 and step
 *                     8) and item A28 (help never starts a command); ADR 0506.
 */
import { readCommand } from "@stackra/console";

import { ROOT_HELP_GROUPS } from "#node/front-door/constants/root-help-groups.constant";
import type { CliCommands } from "#node/types/cli-commands.type";

/** One row of the page. */
type Row = { readonly name: string; readonly description: string };

/** The visible rows of `commands`, by console name (`mcp sync` is `mcp:sync`). */
function rowsOf(commands: CliCommands): Map<string, Row> {
  const rows = new Map<string, Row>();
  for (const command of commands) {
    const row =
      typeof command === "function"
        ? (() => {
            const structure = readCommand(command);
            if (structure.hidden) return undefined;
            const aliases = structure.aliases.length > 0 ? `, ${structure.aliases.join(", ")}` : "";
            return {
              key: structure.name,
              name: `${structure.name}${aliases}`,
              description: structure.description,
            };
          })()
        : {
            key: command.name.replaceAll(" ", ":"),
            name: command.name.replaceAll(" ", ":"),
            description: command.summary,
          };
    if (row === undefined) continue;
    rows.set(row.key, { name: row.name, description: row.description });
  }
  return rows;
}

/**
 * The root help page.
 *
 * @param commands - the commands of this run, native or legacy.
 * @param version - the CLI's version.
 * @example
 * io.out(renderRootHelp(COMMANDS, cliVersion()));
 */
export function renderRootHelp(commands: CliCommands, version: string): string {
  const rows = rowsOf(commands);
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
  lines.push("", `Run "stackra help <command>" for a command's arguments and options.`, "");
  return lines.join("\n");
}
