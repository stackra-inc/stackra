/**
 * Stackra file contract:
 * Purpose: `NewToolCommand`, the `new` tool of the local MCP: runs `stackra new <kind> <name>` with the options the CLI
 *          takes for it, where `kind` is one of the kinds the host says `stackra new` takes (the CLI passes its own
 *          `newKinds()`: the member, `ui-package`, `app:*` and feature kinds) and `name` is kebab-case, and returns the
 *          run with its output (the files written, or why it refused). A feature kind (`module`, `model`, `migration`,
 *          `action`, `query`) runs in the service `member` names, as `stackra new` does inside a service.
 * Boundary: runs through the CLI runner only, so `new`'s own refusals apply (a folder that exists, an unknown category
 *           or area, a feature kind outside a service). Writes only inside the new member's folder or the named
 *           service: `--repo`, which writes into another checkout, is not offered. Every option is passed as
 *           `--flag=value`, so no value reads as a flag. It holds no copy of the kind list (STA-3659): `serveLocalMcp`
 *           lists the host's kinds as the `kind` enum, and a kind outside them is refused here before anything runs.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: create members and kinds); ADR 0294 (rule R12); STA-2873; STA-3659.
 */
import { Argument, Command, CommandError, Option, type CommandIo } from "@stackra/console";
import { Int, Str } from "@stackra/validation";

import { runToolCommand } from "#node/functions/run-tool-command.function";
import type { DevToolHost } from "#core/ports/dev-tool-host.port";

/** A kebab-case name, as `stackra new` requires. */
const KEBAB = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/** A kind as `stackra new` spells them (`service`, `ui-package`, `app:console`): never a flag, never two words. */
const KIND = /^[a-z][a-z0-9]*([:-][a-z0-9]+)*$/;

/** Creates a member. */
export class NewToolCommand extends Command({
  name: "new",
  description:
    "Create a member with `stackra new <kind> <name>` (a package, UI package, service, seed pack, tooling preset or " +
    "app), or add a module, model, migration, action or query to the service `member` names; returns the files written",
  bin: true,
  tool: { readOnly: false, destructive: false, idempotent: false },
}) {
  /** What to create. */
  @Argument({
    description:
      "What to create, such as `service`, `package`, `app:console` or `action` (the kinds `stackra new` takes)",
  })
  @Str({
    pattern: KIND,
    message: "a kind of stackra new, such as service or app:console",
  })
  kind!: string;

  /** The new member's name. */
  @Argument({ description: "Its kebab-case name, such as `loyalty-kit`" })
  @Str({
    pattern: KEBAB,
    message: "a kebab-case name, such as loyalty-kit",
  })
  name!: string;

  /** A package's category. */
  @Option({ description: "A package's category: a folder under packages/ (such as `data`)" })
  @Str
  category?: string;

  /** A service's API area. */
  @Option({ description: "A service's API area (an ApiArea code)" })
  @Str
  area?: string;

  /** The package description. */
  @Option({ description: "The package.json description (a template kind requires it)" })
  @Str
  description?: string;

  /** The one-line summary. */
  @Option({ description: "The one-line summary (a template kind requires it)" })
  @Str
  summary?: string;

  /** The npm scope. */
  @Option({
    description:
      "The npm scope: a product key or an @npm-scope; the root runway's product when absent",
  })
  @Str
  scope?: string;

  /** Regenerate over an existing member. */
  @Option({
    description: "Regenerate over an existing member: write only missing files, diff the rest",
  })
  over = false;

  /** The package.json keywords. */
  @Option({ description: "package.json keywords, comma-separated" })
  @Str
  keywords?: string;

  /** An app's title. */
  @Option({ description: "An app's title" })
  @Str
  title?: string;

  /** An app's dev port. */
  @Option({ description: "An app's dev port" })
  @Int({
    min: 1,
    max: 65_535,
  })
  port?: number;

  /** Report what would be written. */
  @Option({ description: "Say what would be written without writing" })
  dryRun = false;

  /** A package's entries. */
  @Option({ description: "A package's optional entries: react,native or none" })
  @Str
  entries?: string;

  /** Add the database folders. */
  @Option({ description: "Add the database folders to a package or service" })
  data = false;

  /** An app's build targets. */
  @Option({ description: "An app's build targets: web,pwa,desktop (app:console and app:desktop)" })
  @Str
  targets?: string;

  /** The service a feature kind is added to. */
  @Option({
    description:
      "A feature kind's service: its key (`commerce`), package name or folder; the repository root when absent",
  })
  @Str
  member?: string;

  /** A feature's module. */
  @Option({ description: "A feature's module key" })
  @Str
  module?: string;

  /** A feature's model. */
  @Option({ description: "A feature's model name" })
  @Str
  model?: string;

  /** A model's or migration's fields. */
  @Option({
    description:
      "A model's or migration's fields: name:type[?],… (string, text, int, bool, timestamp, uuid, json, enum(a|b))",
  })
  @Str
  fields?: string;

  /** A model's id prefix. */
  @Option({ description: "A model's id prefix, such as `ord`" })
  @Str
  prefix?: string;

  /** A model that is not tenant-owned. */
  @Option({ description: "A model that no tenant owns" })
  global = false;

  /** A model's table. */
  @Option({ description: "A model's table name" })
  @Str
  table?: string;

  /** The server's runner and environment; absent when the kernel builds the command to read its fields. */
  private readonly host: DevToolHost | undefined;

  constructor(host: DevToolHost) {
    super();
    this.host = host;
  }

  /** Runs `stackra new`, after refusing a kind the host's `stackra new` does not take. */
  handle(io: CommandIo): Promise<number> {
    const kinds = this.host?.newKinds() ?? [];
    if (kinds.length > 0 && !kinds.includes(this.kind))
      throw new CommandError(`stackra new takes no kind ${JSON.stringify(this.kind)}`, {
        fix: `name one of: ${kinds.join(", ")}`,
      });
    const values: [string, string | number | undefined][] = [
      ["category", this.category],
      ["area", this.area],
      ["description", this.description],
      ["summary", this.summary],
      ["scope", this.scope],
      ["keywords", this.keywords],
      ["title", this.title],
      ["port", this.port],
      ["entries", this.entries],
      ["targets", this.targets],
      ["module", this.module],
      ["model", this.model],
      ["fields", this.fields],
      ["prefix", this.prefix],
      ["table", this.table],
    ];
    return runToolCommand(
      io,
      this.host,
      [
        "new",
        this.kind,
        this.name,
        ...values.flatMap(([flag, value]) => (value === undefined ? [] : [`--${flag}=${value}`])),
        ...(this.over ? ["--over"] : []),
        ...(this.dryRun ? ["--dry-run"] : []),
        ...(this.data ? ["--data"] : []),
        ...(this.global ? ["--global"] : []),
      ],
      { member: this.member },
    );
  }
}
