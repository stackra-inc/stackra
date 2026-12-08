/**
 * Stackra file contract:
 * Purpose: `scaffoldFeature(options)`, the feature kinds of `stackra new`, run inside a service: `module` (a new module
 *          folder with its first model), `model` (a model, its create migration, service, view and permissions),
 *          `migration` (the next migration of a module, adding nullable columns to one of its tables and the matching
 *          fields to its model and its view, so the actions and queries scaffolded next type-check, STA-3462),
 *          `action` and `query` (`<verb>-<model>`, with schemas and a unit test, and the action's
 *          L2 permission added to the model's Permissions class). Each declares the packages its files import in the
 *          service's package.json, with the version spec the service already uses for `@stackra/*`, and adds the
 *          `catalog:` entries of those packages that the workspace's catalogs lack to its `pnpm-workspace.yaml`
 *          (`ensureWorkspaceCatalogs`: the PGlite test peers of a model or migration were in no starter catalog, so
 *          `pnpm install` failed, STA-3472). A tenant-owned model in a service that runs `@stackra/tenancy` also gets
 *          the service a `test:int` script and the Postgres container peers, since gen then writes the row-security
 *          test of the integration tier (STA-3471). An `enum(<a>|<b>)` field also writes its `Enum.of` file in the
 *          module's `enums/` (unless the module has it), and a `json` or enum field added by a migration brings its
 *          `import type` into the model; an action of another verb with `collection` acts on the collection, not one
 *          row (STA-3474). The dependency maps it extends stay in code-point order (`codePointOrder`), the order
 *          oxfmt's package.json sort keeps (STA-2869).
 * Boundary: writes only inside the service: the new files, the Permissions class or model it extends, and
 *           package.json; outside it, only the missing catalog entries of the workspace's `pnpm-workspace.yaml`.
 *           Refuses before writing anything when a file it would create exists, a name is not
 *           kebab-case, the module or model is missing (or, for `module`, already there), or a migration's `--table`
 *           names a table no migration of the module creates (an ALTER of it would fail every replay, STA-3462).
 *           `dryRun` writes nothing.
 *           Never installs or runs gen; the next steps say to. The written files are formatted with the oxfmt the
 *           workspace installs (`node_modules/.bin/oxfmt` between the service and the workspace root), as `scaffold`
 *           formats a member; without one, a note says to. In a service that runs `@stackra/tenancy` a new
 *           model is tenant-owned unless `global`.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3); ADR 0294 (decisions 13, 20 and 21); ADR 0305; ADR 0159 (as amended);
 *                     ADR 0239 (decision 1); ADR 0135 (rule 2); ADR 0099 and STA-2096 (the L2 write floor); ADR 0136;
 *                     STA-2869; STA-3462; STA-3471; STA-3472; STA-3474.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";

import { PUBLIC_ID_PREFIXES } from "@stackra/gen";
import { camelCase, snakeCase } from "@stackra/support";

import { CliUsageError } from "#node/errors/cli-usage.error";
import { actionFiles } from "#node/feature-scaffold/functions/action-files.function";
import { appendMembers } from "#node/feature-scaffold/functions/append-members.function";
import { contractHeader } from "#node/feature-scaffold/functions/contract-header.function";
import { decoratorNames } from "#node/feature-scaffold/functions/decorator-names.function";
import { derivePrefix } from "#node/feature-scaffold/functions/derive-prefix.function";
import { ensureImport } from "#node/feature-scaffold/functions/ensure-import.function";
import { enumFile } from "#node/feature-scaffold/functions/enum-file.function";
import { migrationFiles } from "#node/feature-scaffold/functions/migration-files.function";
import { modelFiles } from "#node/feature-scaffold/functions/model-files.function";
import { modelNames } from "#node/feature-scaffold/functions/model-names.function";
import { nextMigrationNumber } from "#node/feature-scaffold/functions/next-migration-number.function";
import { parseFields } from "#node/feature-scaffold/functions/parse-fields.function";
import { propertyLines } from "#node/feature-scaffold/functions/property-lines.function";
import { queryFiles } from "#node/feature-scaffold/functions/query-files.function";
import { readModel } from "#node/feature-scaffold/functions/read-model.function";
import { resolveMember } from "#node/feature-scaffold/functions/resolve-member.function";
import { singular } from "#node/feature-scaffold/functions/singular.function";
import { FEATURE_KINDS } from "#node/feature-scaffold/constants/feature-kinds.constant";
import type { FeatureField } from "#node/feature-scaffold/types/feature-field.type";
import type { FeatureOptions } from "#node/feature-scaffold/types/feature-options.type";
import type { FeatureResult } from "#node/feature-scaffold/types/feature-result.type";
import { cliVersion } from "#node/functions/cli-version.function";
import { codePointOrder } from "#node/functions/code-point-order.function";
import { ensureWorkspaceCatalogs } from "#node/functions/ensure-workspace-catalogs.function";
import { workspaceRoot } from "#node/functions/workspace-root.function";
import type { TemplateFile } from "#node/types/template-file.type";

/** A kebab-case name. */
const KEBAB = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/** A table name as `--table` takes it: snake_case, starting with a letter (`order_lines`). */
const SNAKE = /^[a-z][a-z0-9_]*$/;

/** The packages each kind's files import, as dependencies: `zod` for the schemas gen compiles from the shapes. */
const RUNTIME: Readonly<Record<string, readonly string[]>> = {
  model: [
    "@stackra/contracts",
    "@stackra/database",
    "@stackra/iam",
    "@stackra/model",
    "@stackra/validation",
    "zod",
  ],
  migration: ["@stackra/database"],
  action: ["@stackra/actions", "@stackra/contracts", "@stackra/validation", "zod"],
  query: ["@stackra/actions", "@stackra/contracts", "@stackra/validation", "zod"],
};

/**
 * The packages gen's generated wiring imports once a service has these pieces, so the first `stackra gen` after the
 * scaffold passes `generated_dependency_missing`: the console entry of `@stackra/database`'s commands (a model), and
 * the event bus and queues the action pipeline runs on (an action or query).
 */
const WIRING: Readonly<Record<string, readonly string[]>> = {
  model: ["@stackra/console"],
  migration: [],
  action: ["@stackra/events", "@stackra/queue"],
  query: ["@stackra/events", "@stackra/queue"],
};

/**
 * What gen's wiring imports for a service that runs `@stackra/tenancy` (its actions, events, queues and crons). Gen
 * binds `SchedulerService` for the crons, whose tick lock is `@stackra/locking`'s `Locks`, so the wiring imports that
 * package too (STA-3273).
 */
const TENANCY_WIRING: readonly string[] = [
  "@stackra/actions",
  // `@stackra/scope` ships an entitlement (`scope.scope_depth`), which gen registers through this package.
  "@stackra/entitlements",
  "@stackra/events",
  "@stackra/locking",
  "@stackra/queue",
  "@stackra/scheduler",
  // The scope tree tenancy consumes: gen wires its module and refuses it undeclared (ADR 0327).
  "@stackra/scope",
];

/** The test packages each kind's tests import, as dev dependencies (the database ones are `@stackra/database`'s peers). */
const TESTING: Readonly<Record<string, readonly string[]>> = {
  model: [
    "@stackra/testing",
    "@electric-sql/pglite",
    "@electric-sql/pglite-pgvector",
    "@mikro-orm/pglite",
  ],
  migration: [
    "@stackra/testing",
    "@electric-sql/pglite",
    "@electric-sql/pglite-pgvector",
    "@mikro-orm/pglite",
  ],
  action: ["@stackra/container", "@stackra/testing"],
  query: ["@stackra/container", "@stackra/testing"],
};

/**
 * The integration tier's peers: the Postgres container the row-security test gen writes for a tenant-owned model runs
 * on (`@stackra/testing`'s postgres helper loads them on first use).
 */
const INT_TESTING: readonly string[] = ["@testcontainers/postgresql", "testcontainers"];

/** The script that runs the integration tier, as `stackra new service --data` writes it. */
const TEST_INT = "stackra test --tier int";

/** A package manifest's dependency maps. */
type Manifest = {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
} & Record<string, unknown>;

/** Every `*.model.ts` file under `folder`. */
function modelFilesUnder(folder: string): string[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".model.ts"))
    .map((entry) => join(entry.parentPath, entry.name));
}

/** The kebab-case models a module declares, from its `models/` folder. */
function modelsOf(moduleFolder: string): string[] {
  const folder = join(moduleFolder, "models");
  return existsSync(folder)
    ? readdirSync(folder)
        .filter((file) => file.endsWith(".model.ts"))
        .map((file) => file.slice(0, -".model.ts".length))
    : [];
}

/**
 * The tables the module's migrations create: each `.create("<table>"` call of a Blueprint schema builder and each raw
 * `create table [if not exists] [<schema>.]<table>`, read from the migration sources, so a migration that adds
 * columns can refuse a table nothing creates (R7 of the 0.34.0 CLI test matrix, STA-3462).
 */
function tablesCreatedIn(moduleFolder: string): Set<string> {
  const folder = join(moduleFolder, "database/migrations");
  const tables = new Set<string>();
  if (!existsSync(folder)) return tables;
  for (const file of readdirSync(folder).filter((entry) => entry.endsWith(".migration.ts"))) {
    const text = readFileSync(join(folder, file), "utf8");
    for (const [, table = ""] of text.matchAll(/\.create\(\s*["'`]([a-z][a-z0-9_]*)["'`]/g))
      tables.add(table);
    for (const [, table = ""] of text.matchAll(
      /create\s+table\s+(?:if\s+not\s+exists\s+)?(?:"?[a-z][a-z0-9_]*"?\.)?"?([a-z][a-z0-9_]*)"?/gi,
    ))
      tables.add(table.toLowerCase());
  }
  return tables;
}

/** The property names a shape class declares (`name!: Type;` or `name?: Type;`), one per line as the scaffold writes them. */
function declaredProperties(text: string): Set<string> {
  return new Set(
    [...text.matchAll(/^\s*(?:readonly\s+)?([a-zA-Z_]\w*)[!?]:/gm)].map(([, name = ""]) => name),
  );
}

/** The Permissions file of a model with only `verb` at `level`, for a module that has none yet. */
function permissionsFile(
  names: ReturnType<typeof modelNames>,
  verb: string,
  level: string,
): string {
  const words = names.snake.replaceAll("_", " ");
  return [
    contractHeader({
      purpose: `\`${names.className}Permissions\`, the permissions of the ${words} model: \`${names.schema}.${names.snake}.<verb>\`, each with its risk.`,
      boundary:
        "statics only; the value is the risk. The key is derived from the module, the class (minus `Permissions`) and the static. A query reads `read`; each action adds its own verb at L2 or above.",
      runtime: "isomorphic",
      contract: "ADR 0294 (decision 20: permissions); ADR 0208 (names); ADR 0099 (risk).",
    }),
    `import { Permission, Permissions } from "@stackra/iam";`,
    "",
    `/** The ${words} permissions. */`,
    `export class ${names.className}Permissions extends Permissions {`,
    ...permissionLines(names, verb, level),
    "}",
    "",
  ].join("\n");
}

/** The doc and static of one permission. */
function permissionLines(
  names: ReturnType<typeof modelNames>,
  verb: string,
  level: string,
): string[] {
  const doc =
    verb === "read"
      ? `Read the ${names.table.replaceAll("_", " ")}.`
      : `${verb.charAt(0).toUpperCase()}${verb.slice(1).replaceAll("_", " ")} ${/^[aeiou]/.test(names.snake) ? "an" : "a"} ${names.snake.replaceAll("_", " ")}.`;
  return [`  /** ${doc} */`, `  static readonly ${camelCase(verb)} = Permission.${level};`];
}

/**
 * `text` importing `name` as a type from `from`: merged into the file's `import type` line of that source, or a new
 * line after the last import (after a blank line when it is the module's own `#` import and the file has none yet).
 */
function ensureTypeImport(text: string, name: string, from: string): string {
  const quoted = JSON.stringify(from);
  const line = new RegExp(
    `^import type \\{([^}]*)\\} from ${quoted.replaceAll("/", "\\/")};$`,
    "m",
  );
  const match = line.exec(text);
  if (match !== null) {
    const names = new Set(
      (match[1] ?? "")
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean),
    );
    names.add(name);
    return text.replace(
      line,
      `import type { ${[...names].toSorted().join(", ")} } from ${quoted};`,
    );
  }
  // The line joins its group: a package after the last package import, a `#` import after the last `#` import; the
  // first `#` import of a file goes after the packages, a blank line between.
  const local = from.startsWith("#");
  const imports = [...text.matchAll(/^import [^;]*;$/gm)];
  const group = imports.filter((entry) => entry[0].includes('from "#') === local);
  const added = `import type { ${name} } from ${quoted};`;
  const last = group.at(-1) ?? (local ? imports.at(-1) : undefined);
  if (last === undefined) {
    const first = imports.at(0);
    return first === undefined
      ? `${added}\n${text}`
      : `${text.slice(0, first.index)}${added}\n${text.slice(first.index)}`;
  }
  const end = last.index + last[0].length;
  const gap = local && group.length === 0 ? "\n" : "";
  return `${text.slice(0, end)}\n${gap}${added}${text.slice(end)}`;
}

/**
 * Writes one piece of a feature into a service.
 *
 * @param options - the kind, the name and the flags.
 * @throws CliUsageError on a bad name or flag, a missing service, module or model, or a file that exists.
 * @example
 * scaffoldFeature({ kind: "action", name: "create-order", module: "orders", cwd: "/repo/services/shop" });
 */
export function scaffoldFeature(options: FeatureOptions): FeatureResult {
  const { kind, name } = options;
  if (!FEATURE_KINDS.includes(kind))
    throw new CliUsageError(`name the kind: ${FEATURE_KINDS.join(", ")}`);
  if (!KEBAB.test(name))
    throw new CliUsageError(
      `name it in kebab-case, such as ${kind === "action" ? "create-order" : kind === "query" ? "list-orders" : kind === "migration" ? "add-notes-to-orders" : kind === "module" ? "orders" : "order"}`,
    );
  for (const [flag, value] of [
    ["--module", options.module],
    ["--model", options.model],
  ] as const)
    if (value !== undefined && !KEBAB.test(value))
      throw new CliUsageError(`${flag} ${value} is not kebab-case`);
  if (options.table !== undefined && !SNAKE.test(options.table))
    throw new CliUsageError(`--table ${options.table} is not snake_case, such as order_lines`);
  const member = resolveMember(options.cwd, options.member);
  const manifestFile = join(member, "package.json");
  const manifest = JSON.parse(readFileSync(manifestFile, "utf8")) as Manifest;
  const modulesFolder = join(member, "src/modules");

  const moduleKey = kind === "module" ? name : options.module;
  if (moduleKey === undefined)
    throw new CliUsageError(`a ${kind} needs --module <key>, a folder under src/modules/`);
  const moduleFolder = join(modulesFolder, moduleKey);
  if (kind === "module" && existsSync(moduleFolder))
    throw new CliUsageError(`src/modules/${moduleKey} already exists`);
  if (kind !== "module" && !existsSync(moduleFolder))
    throw new CliUsageError(
      `src/modules/${moduleKey} does not exist; make it with \`stackra new module ${moduleKey}\``,
    );

  const files: TemplateFile[] = [];
  const edits = new Map<string, string>();
  const changed: string[] = [];
  const notes: string[] = [];
  const read = (path: string): string =>
    edits.get(path) ?? readFileSync(join(member, path), "utf8");
  // The source of a `#modules/...` import (an enum's codes, for `readModel`), or undefined when it is not there.
  const readSource = (from: string): string | undefined => {
    const path = `${from.replace(/^#modules\//, "src/modules/")}.ts`;
    const planned = files.find((file) => file.path === path)?.content;
    return planned ?? (existsSync(join(member, path)) ? read(path) : undefined);
  };
  // The `Enum.of` file of each enum field the module does not have yet (STA-3474). gen derives a label key for each
  // code (`enums.<enum>.<code>`) and wants it in every base locale that ships the module's catalogue, so a note says.
  const enumFiles = (fields: readonly FeatureField[], modelWords: string): TemplateFile[] => {
    const made = fields
      .map((field) => enumFile(field, modelWords))
      .filter((file): file is TemplateFile => file !== undefined)
      .filter((file) => !existsSync(join(member, file.path)));
    for (const field of fields)
      if (field.typeImport !== undefined && field.enumValues !== undefined)
        notes.push(
          `when the module ships a lang catalogue, label each code of ${field.typeImport.name} there: enums.${snakeCase(field.typeImport.name)}.<code> (${field.enumValues.join(", ")})`,
        );
    return made;
  };

  if (kind === "module" || kind === "model") {
    const model = kind === "module" ? (options.model ?? singular(name)) : name;
    const names = modelNames(moduleKey, model);
    const modelKey = `${names.schema}.${names.snake}`;
    const taken = new Set<string>(
      Object.entries(PUBLIC_ID_PREFIXES)
        .filter(([, owner]) => owner !== modelKey)
        .map(([prefix]) => prefix),
    );
    for (const file of modelFilesUnder(join(member, "src")))
      for (const [, prefix = ""] of readFileSync(file, "utf8").matchAll(
        /HasPublicId\(\s*"([a-z]+)"\s*\)/g,
      ))
        taken.add(prefix);
    const owned = manifest.dependencies?.["@stackra/tenancy"] !== undefined;
    const fields = parseFields(options.fields, names);
    files.push(
      ...enumFiles(fields, names.snake.replaceAll("_", " ")),
      ...modelFiles({
        names,
        fields,
        prefix: derivePrefix(names.stem, taken, options.prefix),
        owner: options.global === true ? "global" : owned ? "tenant" : "plain",
        number: nextMigrationNumber(join(moduleFolder, "database/migrations")),
        permissions: !existsSync(join(moduleFolder, `access/${names.stem}.permissions.ts`)),
      }),
    );
    // A Permissions class the module already has gets the `read` its queries take.
    const permissionsPath = `src/modules/${moduleKey}/access/${names.stem}.permissions.ts`;
    if (
      existsSync(join(member, permissionsPath)) &&
      !/static\s+readonly\s+read\s*=/.test(read(permissionsPath))
    ) {
      edits.set(
        permissionsPath,
        appendMembers(read(permissionsPath), permissionLines(names, "read", "L0")),
      );
      changed.push(`${permissionsPath} (added read at L0)`);
    }
  } else {
    const models = modelsOf(moduleFolder);
    const words = name.split("-");
    // `--model` when given, else the longest tail of the name naming a model of the module, singular or plural
    // (`list-orders`, `add-notes-to-order-lines`); an action or query keeps at least one word for its verb.
    const named = (index: number): string | undefined => {
      const tail = words.slice(index).join("-");
      return [tail, singular(tail)].find((candidate) => models.includes(candidate));
    };
    const at =
      options.model === undefined
        ? words.findIndex(
            (_, index) => index >= (kind === "migration" ? 0 : 1) && named(index) !== undefined,
          )
        : words.findIndex(
            (_, index) =>
              index >= 1 &&
              [words.slice(index).join("-"), singular(words.slice(index).join("-"))].includes(
                options.model ?? "",
              ),
          );
    const model =
      options.model ??
      (at >= 0 ? named(at) : kind === "migration" && models.length === 1 ? models[0] : undefined);
    if (kind === "migration") {
      if (name.startsWith("create-"))
        throw new CliUsageError(
          `a table is created with its model: \`stackra new model <name> --module ${moduleKey}\` writes the model and its create migration`,
        );
      // An enum field belongs to the model the migration is about: it names the enum and its file (STA-3474).
      const owner =
        options.table === undefined && model !== undefined && models.includes(model)
          ? modelNames(moduleKey, model)
          : undefined;
      // With `--table` there is no model to name in the field docs, so they name the table's row in words
      // (`order_lines` -> "order line"): "The note of the order line." is a sentence `doc-standard` accepts (STA-3462).
      const subject =
        options.table === undefined
          ? undefined
          : singular(options.table.replaceAll("_", "-")).replaceAll("-", " ");
      const fields = parseFields(options.fields, owner, subject);
      if (fields.length === 0)
        throw new CliUsageError(
          "a migration needs --fields <name>:<type>?, the nullable columns it adds; a drop, a rename or NOT NULL is written by hand (expand and contract)",
        );
      const required = fields.filter((field) => !field.nullable).map((field) => field.name);
      if (required.length > 0)
        throw new CliUsageError(
          `an added column is nullable, so rows written before it stay valid: write ${required.map((field) => `${field}:<type>?`).join(", ")}; make it NOT NULL in a later migration, after a backfill`,
        );
      if (options.table === undefined && (model === undefined || !models.includes(model)))
        throw new CliUsageError(
          `name the table: --model <a model of ${moduleKey}>, or --table <table> for a table no model of it maps to`,
        );
      // `--table` alters a table some migration of this module creates; one nothing creates would make the ALTER
      // fail on every replay, so it is refused before anything is written (R7 of the 0.34.0 CLI test matrix).
      if (options.table !== undefined && !tablesCreatedIn(moduleFolder).has(options.table))
        throw new CliUsageError(
          `--table ${options.table}: no migration of ${moduleKey} creates it; create it first with \`stackra new model <name> --module ${moduleKey}\`, or name a table one of its migrations creates`,
        );
      const names = model === undefined ? undefined : modelNames(moduleKey, model);
      const table = options.table ?? names?.table ?? "";
      files.push(
        ...enumFiles(fields, (names?.snake ?? "").replaceAll("_", " ")),
        ...migrationFiles({
          module: moduleKey,
          schema: snakeCase(moduleKey),
          name,
          number: nextMigrationNumber(join(moduleFolder, "database/migrations")),
          table,
          fields,
        }),
      );
      // The model gets the fields its table now has, so the entity and the migrations agree.
      if (names !== undefined && options.table === undefined) {
        const path = `src/modules/${moduleKey}/models/${names.stem}.model.ts`;
        const known = readModel(read(path), path, readSource);
        const fresh = fields.filter(
          (field) => !known.fields.some((existing) => existing.name === field.name),
        );
        const decorated = fresh.filter((field) => field.decorators.length > 0);
        const plain = fresh.filter((field) => field.decorators.length === 0);
        let text = appendMembers(
          appendMembers(read(path), propertyLines(decorated), "start"),
          propertyLines(plain),
        );
        const decorators = decoratorNames(fresh);
        if (decorators.length > 0) text = ensureImport(text, decorators, "@stackra/validation");
        // `Json` and the module's enums, as types (STA-3474).
        for (const { typeImport } of fresh)
          if (typeImport !== undefined)
            text = ensureTypeImport(text, typeImport.name, typeImport.from);
        edits.set(path, text);
        changed.push(`${path} (added ${fresh.map((field) => field.name).join(", ")})`);
        // The view gets them too: the actions and queries scaffolded next copy every model field into it, and a field
        // the view lacks is TS2353 in their `create(...)` (R3 of the 0.34.0 CLI test matrix, STA-3462). The same order
        // as the model: decorated fields lead the body, plain ones follow the fields already there; a `Json` or enum
        // field brings its `import type`, as the model's does (STA-3474).
        const viewPath = `src/modules/${moduleKey}/schemas/${names.stem}-view.schema.ts`;
        if (existsSync(join(member, viewPath))) {
          const declared = declaredProperties(read(viewPath));
          const missing = fields.filter((field) => !declared.has(field.name));
          let view = appendMembers(
            appendMembers(
              read(viewPath),
              propertyLines(missing.filter((field) => field.decorators.length > 0)),
              "start",
            ),
            propertyLines(missing.filter((field) => field.decorators.length === 0)),
          );
          const viewDecorators = decoratorNames(missing);
          if (viewDecorators.length > 0)
            view = ensureImport(view, viewDecorators, "@stackra/validation");
          for (const { typeImport } of missing)
            if (typeImport !== undefined)
              view = ensureTypeImport(view, typeImport.name, typeImport.from);
          if (missing.length > 0) {
            edits.set(viewPath, view);
            changed.push(`${viewPath} (added ${missing.map((field) => field.name).join(", ")})`);
          }
          notes.push("add the new fields to the inputs that should carry them");
        } else
          notes.push(
            `add the new fields to ${names.className}View and the inputs that should carry them`,
          );
      }
    } else {
      if (model === undefined || !models.includes(model))
        throw new CliUsageError(
          `${model === undefined ? "name the model" : `${model} is not a model of ${moduleKey}`}: write the ${kind} as <verb>-<model> (such as ${kind === "action" ? "create" : "list"}-${models[0] ?? "order"}) or pass --model; \`stackra new model <name> --module ${moduleKey}\` makes one`,
        );
      const verbWords = at >= 0 ? words.slice(0, at) : words;
      const verb = snakeCase(verbWords.join("-"));
      const names = modelNames(moduleKey, model);
      const modelPath = `src/modules/${moduleKey}/models/${names.stem}.model.ts`;
      const facts = readModel(read(modelPath), modelPath, readSource);
      const standard = verb === "create" || verb === "update" || verb === "delete";
      if (options.collection === true && (kind !== "action" || standard))
        throw new CliUsageError(
          kind === "action"
            ? `--collection is for a verb other than create, update or delete; ${verb} has its own route`
            : "--collection is for an action; a query of another verb already reads a page of the collection",
        );
      files.push(
        ...(kind === "action"
          ? actionFiles({ name, verb, names, model: facts, collection: options.collection })
          : queryFiles({ name, verb, names, model: facts })),
      );
      const permission = kind === "action" ? camelCase(verb) : "read";
      const level = kind === "action" ? "L2" : "L0";
      const permissionsPath = `src/modules/${moduleKey}/access/${names.stem}.permissions.ts`;
      if (!existsSync(join(member, permissionsPath)))
        // A query always takes the model's `read`, never its own verb.
        files.push({
          path: permissionsPath,
          content: permissionsFile(names, kind === "action" ? verb : "read", level),
        });
      else {
        const text = read(permissionsPath);
        const existing = new RegExp(
          `static\\s+readonly\\s+${permission}\\s*=\\s*Permission\\.(L\\d)`,
        ).exec(text);
        if (existing === null) {
          edits.set(
            permissionsPath,
            appendMembers(text, permissionLines(names, kind === "action" ? verb : "read", level)),
          );
          changed.push(`${permissionsPath} (added ${permission} at ${level})`);
        } else if (kind === "action" && (existing[1] === "L0" || existing[1] === "L1"))
          notes.push(
            `${permissionsPath}: ${permission} is ${existing[1]}, but an action writes, so gen wants L2 or above`,
          );
      }
      if (kind === "action" && !standard)
        notes.push(
          options.collection === true
            ? `write what ${verb.replaceAll("_", " ")} does in src/modules/${moduleKey}/actions/${name}.action.ts (it acts on the ${names.table.replaceAll("_", " ")} and answers how many) and the fields it takes in ${name}-input.schema.ts`
            : `write what ${verb.replaceAll("_", " ")} does in src/modules/${moduleKey}/actions/${name}.action.ts (it loads the ${names.snake.replaceAll("_", " ")} and answers it); for an action on the collection, not one row, use --collection`,
        );
    }
  }

  const exists = files
    .filter((file) => existsSync(join(member, file.path)))
    .map((file) => file.path);
  if (exists.length > 0)
    throw new CliUsageError(`already there, nothing written: ${exists.join(", ")}`);

  // The packages the new files import, declared with the spec the service already uses for `@stackra/*`.
  const pieces = kind === "module" ? "model" : kind;
  const declared = { ...manifest.dependencies, ...manifest.devDependencies };
  const stackraSpec =
    Object.entries(declared).find(([dependency]) => dependency.startsWith("@stackra/"))?.[1] ??
    `^${cliVersion()}`;
  const added: string[] = [];
  const declare = (field: "dependencies" | "devDependencies", dependency: string): void => {
    if (declared[dependency] !== undefined) return;
    const spec = dependency.startsWith("@stackra/") ? stackraSpec : "catalog:";
    // Code-point order, the order pnpm writes and oxfmt's package.json sort keeps: `localeCompare` puts `@types/x`
    // or an upper-case name elsewhere, and the service then fails the app's `oxfmt --check .` (STA-2869).
    manifest[field] = Object.fromEntries(
      Object.entries({ ...manifest[field], [dependency]: spec }).toSorted(([left], [right]) =>
        codePointOrder(left, right),
      ),
    );
    declared[dependency] = spec;
    added.push(dependency);
  };
  const tenancy = manifest.dependencies?.["@stackra/tenancy"] !== undefined;
  for (const dependency of [
    ...(RUNTIME[pieces] ?? []),
    ...(WIRING[pieces] ?? []),
    ...(tenancy && pieces !== "migration" ? TENANCY_WIRING : []),
  ])
    declare("dependencies", dependency);
  for (const dependency of TESTING[pieces] ?? []) declare("devDependencies", dependency);
  // A tenant-owned model makes gen write `.stackra/tests/tenant-isolation.int.test.ts` (with @stackra/database,
  // @stackra/tenancy and @stackra/testing declared), which runs under `test:int` on a Postgres container: the script
  // and the container peers come with the model, so the generated test has a task to run it (STA-3471).
  let scripted = false;
  if (tenancy && pieces === "model" && options.global !== true) {
    for (const dependency of INT_TESTING) declare("devDependencies", dependency);
    const scripts = (manifest["scripts"] ?? {}) as Record<string, string>;
    if (scripts["test:int"] === undefined) {
      manifest["scripts"] = { ...scripts, "test:int": TEST_INT };
      scripted = true;
    }
  }
  if (added.length > 0) changed.push(`package.json (declared ${added.join(", ")})`);
  if (scripted) changed.push(`package.json (added the test:int script: ${TEST_INT})`);
  // The `catalog:` entries just declared that the workspace's catalogs lack go into its pnpm-workspace.yaml, so the
  // next `pnpm install` resolves them (STA-3472); a dry run only reports them.
  const workspace = workspaceRoot(member);
  const catalogs = ensureWorkspaceCatalogs({
    root: workspace,
    dependencies: Object.fromEntries(
      added.map((dependency) => [dependency, declared[dependency] ?? ""]),
    ),
    dryRun: options.dryRun === true,
  });
  if (catalogs.added.length > 0)
    changed.push(
      `${relative(member, join(workspace, "pnpm-workspace.yaml"))} (added ${catalogs.added.join(", ")})`,
    );
  for (const entry of catalogs.unknown)
    notes.push(
      `add ${entry} to a catalog in pnpm-workspace.yaml before installing (catalogMode: strict)`,
    );

  if (options.dryRun !== true) {
    for (const file of files) {
      const target = join(member, file.path);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, file.content);
    }
    for (const [path, text] of edits) writeFileSync(join(member, path), text);
    if (added.length > 0 || scripted)
      writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
    if (options.format !== false) {
      const touched = [
        ...files.map((file) => file.path),
        ...edits.keys(),
        ...(added.length > 0 || scripted ? ["package.json"] : []),
      ].map((path) => join(member, path));
      const root = workspaceRoot(member);
      let oxfmt: string | undefined;
      for (let folder = member; oxfmt === undefined; folder = dirname(folder)) {
        const candidate = join(folder, "node_modules/.bin/oxfmt");
        if (existsSync(candidate)) oxfmt = candidate;
        else if (folder === root || dirname(folder) === folder) break;
      }
      try {
        if (oxfmt === undefined) throw new Error("no oxfmt");
        execFileSync(oxfmt, ["--write", ...touched], { cwd: root, stdio: "pipe" });
      } catch {
        notes.push("format the new files: `oxfmt --write src/modules` (no installed oxfmt ran)");
      }
    }
  }
  return {
    member,
    created: files.map((file) => file.path).toSorted(),
    changed,
    dependencies: added,
    notes,
  };
}
