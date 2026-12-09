/**
 * Stackra file contract:
 * Purpose: `NewCommand`, `stackra new <kind> <name>`: writes a new member in the v3 shape (a package, service or seed
 *          pack from the CLI's own templates, a tooling preset or an app from `tools/scaffold/templates`), or regenerates
 *          one with `--over`; inside a service it adds a module, model, migration, action or query instead
 *          (`--module`, `--model`, `--fields`, `--prefix`, `--global`, `--table`, `--member`). The body is
 *          `NEW_COMMAND`, unchanged; every option it reads is a field here. In a
 *          terminal, what the kind needs and the line left out is asked first (`askNew`): the kind, the name, a
 *          service's area, a package's category, a template's description and summary.
 * Boundary: writes only inside the one member folder (the body's rules); never installs or runs gen.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3); ADR 0294 (rule R12); ADR 0295; ADR 0349 (decision 2); ADR 0506; ADR 0500 (decision 7);
 *                     STA-1210; STA-2883; ADR 0282 decision 3 for the feature kinds (f63e5139a); ADR 0249 and STA-3664
 *                     (`--targets`).
 */
import { Argument, Command, Option, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { NEW_COMMAND } from "#node/constants/new-command.constant";
import { askNew } from "#node/functions/ask-new.function";
import { runBody } from "#node/functions/run-body.function";
import type { CliCommand } from "#node/types/cli-command.type";

/** Creates a member. */
export class NewCommand extends Command({
  name: "new",
  description: NEW_COMMAND.summary,
  bin: true,
  examples: [
    "stackra new service billing --area admin",
    "stackra new package loyalty-kit --category commerce",
    'stackra new app:docs handbook --description "A handbook." --summary "Use it for the team docs."',
    'stackra new app:console shop --targets web,pwa,desktop --description "The shop." --summary "Use it to sell."',
    "stackra new model invoice --module billing --fields title:string,notes:text?",
  ],
}) {
  /** The body it runs, unchanged; every option the body reads is a field here. */
  static readonly body: CliCommand = NEW_COMMAND;

  /** What to create: a member kind, or (inside a service) a feature kind the body hands to scaffoldFeature. */
  @Argument({
    description:
      "What to create: package, service, seed-pack, tooling or an app:<console|mobile|desktop|docs>; inside a service: module, model, migration, action or query",
    optional: true,
  })
  @Str
  kind?: string;

  /** Its name, in kebab-case (such as loyalty-kit) */
  @Argument({
    description: "Its name, in kebab-case (such as loyalty-kit)",
    optional: true,
  })
  @Str
  name?: string;

  /** A package's folder under packages/, such as data */
  @Option({ description: "A package's folder under packages/, such as data" })
  @Str
  category?: string;

  /** A service's API area */
  @Option({ description: "A service's API area" })
  @Str
  area?: string;

  /** One sentence: the package.json description, and the opening of README.md and AGENTS.md */
  @Option({
    description:
      "One sentence: the package.json description, and the opening of README.md and AGENTS.md",
  })
  @Str
  description?: string;

  /** One sentence for agents: when to reach for the member (stackra.summary) */
  @Option({
    description: "One sentence for agents: when to reach for the member (stackra.summary)",
  })
  @Str
  summary?: string;

  /** The npm scope: a product key (velora) or a scope (default: the root runway product). */
  @Option({
    description:
      "The npm scope: a product key (velora) or @scope (default: the root runway's product)",
  })
  @Str
  scope?: string;

  /** Regenerate over an existing member: write the missing files, show a diff for the rest */
  @Option({
    description:
      "Regenerate over an existing member: write the missing files, show a diff for the rest",
  })
  over = false;

  /** A template's keywords, comma-separated */
  @Option({ description: "A template's keywords, comma-separated" })
  @Str
  keywords?: string;

  /** A template app's title */
  @Option({ description: "A template app's title" })
  @Str
  title?: string;

  /** A template app's dev port (default: the first free one) */
  @Option({ description: "A template app's dev port (default: the first free one)" })
  @Str
  port?: string;

  /** An app's build targets (ADR 0249): web, pwa and desktop, comma-separated; app:console and app:desktop only */
  @Option({
    description:
      "An app's build targets, comma-separated: web, pwa, desktop (app:console and app:desktop; default: the template's)",
  })
  @Str
  targets?: string;

  /** Create it in this repository folder instead of this workspace */
  @Option({ description: "Create it in this repository folder instead of this workspace" })
  @Str
  repo?: string;

  /** List what would be written; write nothing */
  @Option({ description: "List what would be written; write nothing" })
  dryRun = false;

  /** A package's optional entries: react, native, both comma-separated, or none */
  @Option({
    description: "A package's optional entries: react, native, both comma-separated, or none",
  })
  @Str
  entries?: string;

  /** A package with database folders, or a service with its database */
  @Option({ description: "A package with database folders, or a service with its database" })
  data = false;

  /** A feature kind's service folder (default: the service the command runs in) */
  @Option({ description: "A feature kind's service folder (default: the service you are in)" })
  @Str
  member?: string;

  /** The module a model or migration goes in */
  @Option({ description: "The module a model or migration goes in" })
  @Str
  module?: string;

  /** The model an action, query or migration is about */
  @Option({ description: "The model an action, query or migration is about" })
  @Str
  model?: string;

  /** A model's or migration's columns: name:type[?],... (a trailing ? makes one nullable) */
  @Option({ description: "A model's or migration's columns: name:type[?],..." })
  @Str
  fields?: string;

  /** A model's public id prefix (default: one free in gen's registry and the service's models) */
  @Option({ description: "A model's public id prefix, such as abc (default: a free one)" })
  @Str
  prefix?: string;

  /** A model that no tenant owns (Model.global), in a service that runs tenancy */
  @Option({ description: "A model no tenant owns (Model.global), in a service that runs tenancy" })
  global = false;

  /** A model's table name (default: from the model's name) */
  @Option({ description: "A model's table name (default: from the model's name)" })
  @Str
  table?: string;

  /**
   * An action of a verb other than create, update or delete that acts on the whole collection, not one row. The body
   * reads it, so it is declared here or the line never reaches it.
   */
  @Option({
    description:
      "An action on the whole collection, not one row (verbs other than create, update, delete)",
  })
  collection = false;

  /** Asks what the kind needs (in a terminal), then writes the member; the exit code is the body's. */
  async handle(io: CommandIo): Promise<number> {
    const answers = await askNew(
      io,
      {
        kind: this.kind,
        name: this.name,
        category: this.category,
        area: this.area,
        description: this.description,
        summary: this.summary,
        repo: this.repo,
        entries: this.entries,
        data: this.data,
      },
      io.cwd,
    );
    return runBody(io, NEW_COMMAND, {
      values: {
        category: answers.category,
        area: answers.area,
        description: answers.description,
        summary: answers.summary,
        scope: this.scope,
        over: this.over,
        keywords: this.keywords,
        title: this.title,
        port: this.port,
        targets: this.targets,
        repo: this.repo,
        "dry-run": this.dryRun,
        entries: this.entries,
        data: this.data,
        member: this.member,
        module: this.module,
        model: this.model,
        fields: this.fields,
        prefix: this.prefix,
        global: this.global,
        table: this.table,
        collection: this.collection,
      },
      positionals: [answers.kind, answers.name].filter(
        (word): word is string => word !== undefined,
      ),
    });
  }
}
