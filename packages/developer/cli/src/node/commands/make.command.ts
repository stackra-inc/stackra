/**
 * Stackra file contract:
 * Purpose: `MakeCommand`, `stackra make <module|model|action|query> <name> --member <service> [--module <folder>]
 *          [--prefix <abc>] [--global] [--create-module] [--field <name>:<type>[:<max>][?]]...
 *          [--description <text>] [--dry-run]`: writes one module (its folder and README), model (with its create-table migration), action
 *          or query (with its input and output shapes and, when missing, the resource's permissions class) into a
 *          service member, then runs `stackra gen` over the member and explains each code gen printed from the
 *          published refusal catalogue. `<name>` is in the casing gen expects: a kebab-case module folder, a
 *          PascalCase model class, or an action or query key `<resource>.<verb>`. A model is tenant-owned unless
 *          `--global` says otherwise; a module that does not exist is created only with `--create-module`.
 *          `--dry-run` prints the plan and a diff per file and writes nothing. The result is the `--json` data; exits
 *          1 on a refusal or a gen failure.
 * Boundary: the implementation is `runGenerator` of `@stackra/mcp`, the same one the `generate_*` tools of
 *           `stackra mcp` call, given gen's own table naming, an in-process gen run and the refusal catalogue. It
 *           writes only inside the named service, never through a link: new files, and the service's `package.json`
 *           when a tenant-owned model needs `@stackra/tenancy`; it never overwrites any other file.
 * Runtime: node
 * Governing contract: ADR 0282 (decisions 3 and 5: one core for the CLI and the local MCP); ADR 0294 (decisions 13,
 *                     20 and 21); ADR 0506; STA-3294 question 7 (real generators, shared with `stackra make`).
 */
import { Argument, Command, Option, type CommandIo } from "@stackra/console";
import { refusalDocument, tableName } from "@stackra/gen";
import { generatorText, runGenerator, type GeneratorKind } from "@stackra/mcp/node";
import { List, Str } from "@stackra/validation";

import { genMemberOutcome } from "#node/functions/gen-member-outcome.function";
import { parseFieldFlag } from "#node/functions/parse-field-flag.function";
import { workspaceRoot } from "#node/functions/workspace-root.function";

/** `{ [key]: value }`, or nothing when the flag was not given. */
const given = (value: unknown, key: string): Record<string, unknown> =>
  value === undefined ? {} : { [key]: value };

/** Writes one module, model, action or query into a service, then runs gen over it. */
export class MakeCommand extends Command({
  name: "make",
  description: "Write a module, model, action or query into a service, then run gen over it",
  bin: true,
  examples: [
    "stackra make module notes --member example --description 'Notes a user writes.'",
    "stackra make model Note --member example --module notes --prefix not --field title:string:120",
    "stackra make action note.create --member example --module notes --field title:string:120",
    "stackra make query note.get --member example --module notes --dry-run",
  ],
}) {
  /** What to write. */
  @Argument({
    description: "What to write",
    choices: ["module", "model", "action", "query"],
  })
  kind!: string;

  /** The name, in the casing gen expects. */
  @Argument({
    description:
      "A kebab-case module folder, a PascalCase model class, or an action or query key resource.verb",
  })
  name!: string;

  /** The service member. */
  @Option({ description: "The service: its folder under services/ (example)" })
  @Str({ max: 300 })
  member?: string;

  /** The module of a model, action or query. */
  @Option({ description: "The module folder under src/modules/ (model, action and query)" })
  @Str({ max: 300 })
  module?: string;

  /** A model's public id prefix. */
  @Option({ description: "The model's public id prefix, 2 to 6 lowercase letters" })
  @Str({ max: 300 })
  prefix?: string;

  /** Makes a model global by design instead of tenant-owned. */
  @Option({
    description:
      "A global model: one table every tenant shares (default: tenant-owned, with row-level security)",
  })
  global = false;

  /** Creates the module when it does not exist yet. */
  @Option({ description: "Create the module (its folder and README) when it does not exist yet" })
  createModule = false;

  /** The fields of a model or of an action's or query's input. */
  @Option({
    description: "A field, name:type[:max][?] (types: string, integer, decimal, boolean, date)",
  })
  @List
  field: string[] = [];

  /** One sentence for the doc comments. */
  @Option({ description: "One sentence: what it is or does (required for a module)" })
  @Str({ max: 300 })
  description?: string;

  /** Prints the plan and its diffs without writing a file or running gen. */
  @Option({ description: "Print the plan and diffs; write nothing and run no gen" })
  dryRun = false;

  /** Runs the generator and prints or returns its result. */
  async handle(io: CommandIo): Promise<number> {
    const root = workspaceRoot(io.cwd);
    const kind = this.kind as GeneratorKind;
    // Only what was given goes in, so the generator's schema names what is missing or wrong.
    const input = {
      ...given(this.member, "member"),
      ...(kind === "module" ? { name: this.name } : given(this.module, "module")),
      ...(kind === "model" ? { name: this.name } : {}),
      ...(kind === "action" || kind === "query" ? { key: this.name } : {}),
      ...(kind === "model"
        ? { ...given(this.prefix, "prefix"), ...(this.global ? { tenancy: false } : {}) }
        : {}),
      ...(kind !== "module" && this.createModule ? { createModule: true } : {}),
      ...(kind !== "module" && this.field.length > 0
        ? { fields: this.field.map(parseFieldFlag) }
        : {}),
      ...given(this.description, "description"),
      ...(this.dryRun ? { dryRun: true } : {}),
    };
    const result = await runGenerator(kind, input, {
      root,
      tableName,
      refusals: refusalDocument().refusals,
      gen: (memberRoot) => genMemberOutcome(memberRoot, root),
    });
    if (io.json) io.output.json(result);
    else io.output.line(generatorText(result).trimEnd());
    return result.ok ? 0 : 1;
  }
}
