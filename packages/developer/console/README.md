# @stackra/console

The Stackra command framework, with the look of a Symfony Console and the Laravel installer. A command is a class with
decorated fields, `createConsole` runs a list of them, and `runCommandForTest` tests one in-process. Every product's CLI
shares one layout; only its theme (name, ASCII logo, gradient, accent, optional dark-ground colours, glyph) changes. The ground comes from `STACKRA_GROUND=dark|light`, then `COLORFGBG`, and is dark otherwise.

**Tier:** `tier:lib` (`packages/developer/console`). Decision: ADR 0506. Spec: `.agents/specs/sta-1730-console`.

## A command

```typescript
import { Argument, Command, Option } from "@stackra/console";
import type { CommandIo } from "@stackra/console";
import { Int } from "@stackra/validation";

export class SeedAccountCommand extends Command({
  name: "account:seed",
  description: "Seed an account",
}) {
  @Argument({ description: "The account's slug" })
  account!: string;

  @Option({ short: "c", description: "Rows per table" })
  @Int({ min: 1 })
  count = 10;

  @Option({ description: "Print, do not write" })
  dryRun = false;

  constructor(accounts: AccountService) {
    super();
    this.accounts = accounts;
  }

  async handle(io: CommandIo) {
    const rows = await io.output.task("Seeding", () =>
      this.accounts.seed(this.account, this.count),
    );
    io.output.success(`Seeded ${rows} rows`);
    return { rows }; // the --json data
  }
}
```

The value kind of a field comes from `@Str`, `@Int`, `@Num` or `@List`; an `@Option` with none is a flag
(`--dry-run`, `--no-dry-run`), an `@Argument` with none a string. Initialisers are the defaults. An argument without an
initialiser is required unless it is `@Argument({ optional: true })`.

Options several commands share go in an option set (`class CheckOptionSet extends OptionSet { @Option fix = false; }`,
in `check.option-set.ts`), which each command takes in one field: `@Options(CheckOptionSet) flags = new
CheckOptionSet();`. The command keeps its own name, its help lists each shared flag once, a run fills `this.flags`, and
a flag the set shares with another option of the command is a `ConsoleDeclarationError`.

## A console

```typescript
import { createConsole } from "@stackra/console";
import { nodePorts } from "@stackra/console/node";

process.exitCode = await createConsole({
  name: "acme",
  version: "1.0.0",
  commands: [SeedAccountCommand],
}).run(process.argv.slice(2), nodePorts());
```

Pass `container: () => Container.create(wirings)` to build commands with their collaborators; it is called only to run
a command, never for the list, help or version. A member that runs gen gets its registry from `#stackra/commands`
(STA-1731); a standalone app lists its classes.

**Migration only:** `Command({ name, description, passthrough: true })` ports a command that still parses its own
flags. It declares no fields, `io.rest` holds every token after its name raw, and routing, `--help` and errors stay the
kernel's. It is a state to leave: a CLI pins its remaining list with `passthroughCommands(COMMANDS)` from
`@stackra/console/testing` until that list is empty (ADR 0500 decision 7, STA-1966).

`help <command>` (or `<command> --help`) prints a command's help and never runs it; an unknown name exits 2 with the
closest names. Spaced words run a `:`-joined command, longest match first (`acme mcp sync` runs `mcp:sync`). A value option
may come before the name in its separate-token form (`acme --box 2 ssh`) when every command that declares it takes a value;
`requireCommand: true` makes an invocation that names no command a usage error (exit 2) instead of the list.
`Command({ group, docs, examples })` sets the command's heading in the list and adds examples and a docs link to its
help.

Global options on every command: `-h/--help`, `-V/--version`, `-v/--verbose`, `-q/--quiet`, `-n/--no-interaction`,
`--json`, `--ansi`/`--no-ansi`. Exit codes: 0, the handler's own 0 to 255, 1 (error), 2 (usage), 130 (SIGINT or a
cancelled prompt), 143 (SIGTERM).

## Output, prompts, modes

- `io.output`: `line`, `info`, `success`, `warn`, `error`, `title`, `keyValue`, `list`, `table`, `checklist`,
  `tree`, `note`, `problem`, `present`, `task`, `spinner`, `progress`, `json`, `banner`.
  - `table({ columns, rows, groupBy })`: a `status` column draws `✓ ok`, `⚠ warn` or `✗ fail` (a symbol and a word,
    never colour alone), and the widest text column is cut with `…` to fit the width.
  - `checklist({ rows })`: rows of `{ name, status, detail?, fix?, group? }` under their groups, each fix on its own
    line, then "7 passed · 1 warning · 1 error". A failed row ends the run with exit 1 unless `handle` returns a code.
  - `tree(nodes)`: one level of children, every level under `--verbose`.
  - Under `--json` a table's or checklist's rows are the data, exactly as given (extra fields kept), unless the command
    calls `io.output.json`. A non-zero exit without a thrown error writes `{ "ok": false, "data": ... }`.
  - Data `handle` returns while writing nothing is presented by its shape: checklist rows, a table, key-value lines.
- Errors: throw `new CommandError(message, { why, fix, docs, detail })`. Every failure renders as one boxed problem
  (what, why, hint, fix command, docs link); the stack, causes and `detail` show only under `--verbose`, and the
  `--json` error carries `why`, `fix` and `docs`.
- Drivers: output goes through the `Renderer` port (`@stackra/console/contracts`). `TextRendererDriver` is the default;
  pass `renderer: (context) => new MyRenderer(context)` in the ports (or `runCommandForTest`'s options) to swap it.
- `io.prompt`: `text`, `password`, `confirm`, `select`, `multiselect`, `search`.
- Plain text (no escape byte, no cursor movement) under `NO_COLOR`, `--no-ansi`, `TERM=dumb` or without a TTY. No
  prompts without a TTY, in CI, with `-n` or with `--json`: a prompt takes its default, or the run exits 2 naming the
  option that answers it. `--json` writes exactly one document, `{ ok, data }` or `{ ok: false, error: { code, message } }`.
- `createConsole({ json: "bare" })` changes that for a CLI whose `--json` shape an ADR has frozen (testbed, ADR 0522): a run
  with no error writes its data alone as one line, whatever the exit code; a failed run writes nothing to stdout; all human
  output, `-v` echo included, goes to stderr. Every other CLI keeps the envelope.
- Right-to-left text is measured by grapheme so it lines up; no isolate marks are written. On a terminal without bidi or Arabic shaping (`TERM_PROGRAM` claude-desktop, vscode, iTerm.app, Hyper, Tabby), right-to-left runs are written shaped and in visual order; `STACKRA_BIDI=visual|logical` overrides the choice, and pipes and `--json` always get logical text.

## Child processes

`io.process.run(command, args, options)` runs a child in the run's working directory. Its output is captured and shown only
under `--verbose`, and a non-zero exit throws a `CommandError`. `{ interactive: true }` hands the child the terminal and is
refused without one. `{ inherit: true }` shares the standard streams without a terminal: the output is live, not captured
and not redacted. Under `--json` it writes to standard error and ignores standard input. An inherited or interactive
child is refused while a secret option or argument of the run holds a value, because its output cannot be redacted.
`onOutput` receives redacted text a line at a time: output is held until its line ends, so a secret split across two
chunks of the child's pipe is still redacted. The error box redacts its title, its other fields and, under
`--verbose`, the error chain too.

`migrationRelease(option, io, env)` is the release a migrate command names to the database runner: the `--release`
option, else `STACKRA_RELEASE`, else the commit of the checkout at `io.cwd` (`git rev-parse HEAD`, run through
`io.process`), else none. `stackra db migrate` and the member console's `db:migrate` both use it, so a deploy that runs
either in its checkout names its release without a flag.

`ROLLBACK_ENVIRONMENTS` (dev, preview and test) is where a rollback may run; every other environment rolls forward.
`stackra db rollback` and the database runner's `rollback` and `migrate` read this one list.

## Themes

`STACKRA_THEME` is the default. Another product builds its own from its brand kit's colour tokens:
`themeFromBrandTokens(colorJson, { name, logo, glyph, asciiGlyph, gradient: ["sky-500", "sky-200"], accent: "sky-500" })`.

## Testing

```typescript
import { runCommandForTest } from "@stackra/console/testing";

const result = await runCommandForTest([SeedAccountCommand], ["account:seed", "acme", "--json"], {
  answers: ["yes"],
});
expect(result.json).toEqual({ ok: true, data: { rows: 10 } });
```

## A new console app

```sh
pnpm dlx @stackra/console create my-cli
```

`stackra-console create <dir>` asks for the name, the binary and the accent (or takes `--name`, `--bin`, `--accent`),
writes a standalone TypeScript app with a `greet` command, its theme and its tests, and installs it (`--no-install`,
`--pm pnpm|npm`; `--tarballs <dir>` installs `@stackra/*` from packed tarballs for verification).

## Entry points

| Import                       | Holds                                                                      |
| ---------------------------- | -------------------------------------------------------------------------- |
| `@stackra/console`           | the Command kind, `@Argument`, `@Option`, `createConsole`, themes, errors  |
| `@stackra/console/contracts` | leaf types and ports: `Renderer`, table, checklist, tree, problem, prompts |
| `@stackra/console/node`      | `nodePorts()`, `terminalPrompter()`                                        |
| `@stackra/console/testing`   | `runCommandForTest`, `scriptedPrompter`, `memoryText`, `manualSignals`     |
| bin `stackra-console`        | `create`                                                                   |

No module's commands live here: every package exposes its own in its `commands/` group (ADR 0506).
