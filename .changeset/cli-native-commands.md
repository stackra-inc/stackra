---
"@stackra/cli": minor
"@stackra/runway": patch
---

The commands a newcomer runs first (`stackra new`, `gen`, `dev`, `test`, `check`, `verify`, `console`, `db seed`,
`db diff` and the rest that still parsed their own line) are now `@stackra/console` command classes, so no command is
left on the console's passthrough (STA-2883, ADR 0500 decision 7).

- `stackra <command> --help` lists every argument and option with a description and examples; an unknown option or a
  bad choice (`gen --backend tsc`) exits 2 before anything runs.
- `stackra new` in a terminal asks what the line left out: the kind, the name, a service's API area, a package's
  category, and a template kind's description and summary. Without a terminal it asks nothing and exits 2 naming the
  flag; a template kind without `--description` or `--summary` now exits 2 (it exited 1).
- `--json` works on every command. `stackra gen --json` reports each member's outcome and every refusal and warning
  with its code, file, line, column, subject, message and fix (the service runtime's files as a count);
  `stackra check --json` (and `validate`, `verify`, `code:check`, `code:fix`) reports `{ phases, findings }`; a
  command with no data of its own reports its exit code and output lines, and its text moves to standard error.
- Text output is unchanged. `legacyCommand` is gone: a command's name and description live on its class, and the
  front door (`stackra`, `--help`, `help`) still places it under the same heading.
- The tool commands (`dev`, `build`, `start`, `typecheck`, `test`, `lint`) still hand the words after `--` to the
  task's tool at the workspace root, and `stackra dev --verbose` (now the console's own `--verbose`) still shows the
  tool's raw output. The check commands keep `--list` and `--allow-skip`; `--list --json` writes the steps as the
  document's data.

`stackra dev` takes the dev compose's opt-in blocks as `--opt-in <name>[,<name>]` beside `--no-infra` (never released
as `--infra`, which beside `--no-infra` would be its negation); Runway's dev compose message and schema text name
`--opt-in`.
`check`, `validate`, `verify`, `code:check` and `code:fix` take their shared flags from one option set (`@Options`),
with the same names and help.
