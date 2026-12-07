/**
 * Stackra file contract:
 * Purpose: `actionFiles(options)`, the files of `stackra new action <verb>-<model>`: the action (key `<model>.<verb>`,
 *          users and agents), its input and output schemas and its unit test, in the shapes of the template's `notes`
 *          example (STA-3474). `create` stores the model's fields and requires an idempotency key (a create is not
 *          idempotent by itself); `update` changes the ones given and `delete` deletes by public id, each taking an
 *          optional key. Any other verb acts on one row (`PUT /<models>/:<model>Id/<verb>`: it loads the row by
 *          public id inside the action's transaction and answers it, the change itself written there by hand), or,
 *          with `collection`, on the collection (`POST /<models>/<verb>`: no id in the input, a record or an export,
 *          and it answers how many rows the call acted on).
 * Boundary: pure; returns text and writes nothing. The permission the key derives is added to the model's Permissions
 *           class by the caller, at L2. The input mirrors the model's fields `readModel` reads (plain types, `Json` and
 *           the module's enums), so a field of another type is set by hand. The action holds its service in an
 *           explicit field set after `super()`, never a parameter property, as the example does. The test's stand-in
 *           service records what it was asked and never throws: `throw new Error` is banned in tests too.
 * Runtime: node
 * Governing contract: ADR 0098 (actions are the unit); ADR 0294 (decisions 20 and 21: keys and the endpoint
 *                     convention); ADR 0305 (rule 11: schemas in `schemas/`); ADR 0136 and ADR 0360 (decision 4:
 *                     a create requires its idempotency key); ADR 0099 and STA-2096 (every write is at least L2);
 *                     ADR 0022 (tests).
 */
import { pascalCase } from "@stackra/support";

import { article } from "#node/feature-scaffold/functions/article.function";
import { contractHeader } from "#node/feature-scaffold/functions/contract-header.function";
import { decoratorNames } from "#node/feature-scaffold/functions/decorator-names.function";
import { propertyLines } from "#node/feature-scaffold/functions/property-lines.function";
import { sampleValue } from "#node/feature-scaffold/functions/sample-value.function";
import { typeImportLines } from "#node/feature-scaffold/functions/type-import-lines.function";
import type { ModelFacts } from "#node/feature-scaffold/types/model-facts.type";
import type { ModelNames } from "#node/feature-scaffold/types/model-names.type";
import type { TemplateFile } from "#node/types/template-file.type";

/** The contract line of every action file. */
const CONTRACT = "ADR 0098; ADR 0294 (the v3 shape); ADR 0305 (one declaration per file).";

/** What an action does to its model: the three standard verbs, one row by public id, or the collection. */
type ActionKind = "create" | "update" | "delete" | "row" | "collection";

/** The widest line of a generated doc comment, as the file contract block wraps. */
const WIDTH = 120;

/** `text` as doc comment lines that start with `lead`, wrapped at `WIDTH`. */
function wrap(text: string, lead: string): string[] {
  const lines: string[] = [];
  let line = lead;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (line !== lead && line.length + 1 + word.length > WIDTH) {
      lines.push(line);
      line = lead + word;
    } else line = line === lead ? line + word : `${line} ${word}`;
  }
  lines.push(line);
  return lines;
}

/**
 * The files of a new action.
 *
 * @param options - the action's kebab name, its verb, the model's names and facts, and whether a verb other than
 *                  create, update or delete acts on the collection rather than one row.
 * @example
 * actionFiles({ name: "create-order", verb: "create", names, model }).map((file) => file.path);
 * actionFiles({ name: "export-orders", verb: "export", names, model, collection: true });
 */
export function actionFiles(options: {
  readonly name: string;
  readonly verb: string;
  readonly names: ModelNames;
  readonly model: ModelFacts;
  readonly collection?: boolean | undefined;
}): readonly TemplateFile[] {
  const { name, verb, names, model } = options;
  const { className, fields, prefix } = model;
  const pascal = pascalCase(name);
  const key = `${names.snake}.${verb}`;
  const identity = `${names.schema}.${key}@1`;
  const folder = `src/modules/${names.module}`;
  const words = names.snake.replaceAll("_", " ");
  const tableWords = names.table.replaceAll("_", " ");
  // "an order", "a note": the docs read as sentences (STA-3474: "record a audit entry").
  const one = `${article(words)} ${words}`;
  const verbWords = verb.replaceAll("_", " ");
  const idField = `${names.camel}Id`;
  const service = `${className}Service`;
  const input = `${pascal}Input`;
  const output = `${pascal}Output`;
  const kind: ActionKind =
    verb === "create" || verb === "update" || verb === "delete"
      ? verb
      : options.collection === true
        ? "collection"
        : "row";
  const view = (row: string): string =>
    `{ id: ${row}.id, ${fields.map((field) => `${field.name}: ${row}.${field.name}, `).join("")}createdAt: ${row}.createdAt }`;

  // The input schema.
  const inputDoc =
    kind === "create"
      ? `the ${words} to add: its fields`
      : kind === "update"
        ? `the ${words} to change by public id, and the fields to change (a field left out keeps its value)`
        : kind === "collection"
          ? `what to ${verbWords} across the ${tableWords}: add the filter or the values the call takes here`
          : `the ${words} to ${verbWords}, by public id`;
  const inputFields = kind === "create" || kind === "update" ? fields : [];
  const inputLines =
    kind === "create"
      ? propertyLines(fields, (field) => field.nullable)
      : kind === "collection"
        ? []
        : propertyLines(
            [
              {
                name: idField,
                column: names.snake,
                type: `PublicId<${JSON.stringify(prefix)}>`,
                nullable: false,
                decorators: [],
                doc: `The ${words}'s public id.`,
              },
              ...(kind === "update" ? fields : []),
            ],
            (field) => field.name !== idField,
          );
  // Each decorator from where the model imports it; `Schema` from validation; `PublicId` (and `Json` and the module's
  // enums, STA-3474) as types, in one line per source.
  const sources = new Map<string, Set<string>>([["@stackra/validation", new Set(["Schema"])]]);
  for (const decorator of decoratorNames(inputFields)) {
    const source = model.imports.get(decorator) ?? "@stackra/validation";
    sources.set(source, new Set([...(sources.get(source) ?? []), decorator]));
  }
  const typeImports = typeImportLines(
    inputFields,
    kind === "create" || kind === "collection"
      ? new Map()
      : new Map([["@stackra/contracts", ["PublicId"]]]),
  );
  const inputImports = [
    ...typeImports.packages,
    ...[...sources].map(
      ([source, imported]) =>
        `import { ${[...imported].toSorted().join(", ")} } from ${JSON.stringify(source)};`,
    ),
  ].toSorted((left, right) =>
    (/from "([^"]+)"/.exec(left)?.[1] ?? "").localeCompare(/from "([^"]+)"/.exec(right)?.[1] ?? ""),
  );
  const inputFile = [
    contractHeader({
      purpose: `\`${input}\`, the input of \`${identity}\`: ${inputDoc}.`,
      boundary: `a shape class in its own file; the rules are the types and decorators, which gen compiles to the schema.`,
      runtime: "node",
      contract: CONTRACT,
    }),
    ...inputImports,
    "",
    ...(typeImports.local.length > 0 ? [...typeImports.local, ""] : []),
    `/** ${inputDoc.charAt(0).toUpperCase()}${inputDoc.slice(1)}. */`,
    inputLines.length > 0
      ? `export class ${input} extends Schema {`
      : `export class ${input} extends Schema {}`,
    ...(inputLines.length > 0 ? [...inputLines, "}"] : []),
    "",
  ].join("\n");

  // The output schema.
  const outputFile =
    kind === "delete"
      ? [
          contractHeader({
            purpose: `\`${output}\`, the output of \`${identity}\`: the public id and whether a row was deleted.`,
            boundary: `a shape class in its own file; built with \`${output}.create\`, never \`new\`.`,
            runtime: "node",
            contract: CONTRACT,
          }),
          `import type { PublicId } from "@stackra/contracts";`,
          `import { Schema } from "@stackra/validation";`,
          "",
          `/** The ${words} that was deleted. */`,
          `export class ${output} extends Schema {`,
          `  /** The ${words}'s public id. */`,
          `  id!: PublicId<${JSON.stringify(prefix)}>;`,
          "",
          "  /** False when no row had the id (already deleted, or never there). */",
          "  deleted!: boolean;",
          "}",
          "",
        ].join("\n")
      : kind === "collection"
        ? [
            contractHeader({
              purpose: `\`${output}\`, the output of \`${identity}\`: how many ${tableWords} the call acted on.`,
              boundary: `a shape class in its own file; built with \`${output}.create\`, never \`new\`. A field the caller needs back (a file reference, a job id) is added here.`,
              runtime: "node",
              contract: CONTRACT,
            }),
            `import { Int, Schema } from "@stackra/validation";`,
            "",
            `/** What the ${verbWords} did. */`,
            `export class ${output} extends Schema {`,
            `  /** How many ${tableWords} the call acted on. */`,
            "  @Int",
            "  count!: number;",
            "}",
            "",
          ].join("\n")
        : [
            contractHeader({
              purpose: `\`${output}\`, the output of \`${identity}\`: the ${words} as stored.`,
              boundary: `a shape class in its own file; the ${words}'s view, built with \`${output}.create\`.`,
              runtime: "node",
              contract: CONTRACT,
            }),
            `import { ${className}View } from "#modules/${names.module}/schemas/${names.stem}-view.schema";`,
            "",
            `/** The ${words} as stored. */`,
            `export class ${output} extends ${className}View {}`,
            "",
          ].join("\n");

  // The action.
  const body =
    kind === "create"
      ? [
          `    const row = this.${names.plural}.create({`,
          ...fields.map(
            (field) =>
              `      ${field.name}: input.${field.name}${field.nullable ? " ?? null" : ""},`,
          ),
          "    });",
          `    return ${output}.create(${view("row")});`,
        ]
      : kind === "update"
        ? [
            `    const row = await this.${names.plural}.update(`,
            `      { id: input.${idField} },`,
            fields.length === 0 ? "      {}," : "      {",
            ...fields.map(
              (field) =>
                `        ...(input.${field.name} === undefined ? {} : { ${field.name}: input.${field.name} }),`,
            ),
            ...(fields.length === 0 ? [] : ["      },"]),
            "    );",
            `    return ${output}.create(${view("row")});`,
          ]
        : kind === "delete"
          ? [
              `    const deleted = await this.${names.plural}.delete({ id: input.${idField} });`,
              `    return ${output}.create({ id: input.${idField}, deleted: deleted > 0 });`,
            ]
          : kind === "collection"
            ? [
                `    // ${verbWords.charAt(0).toUpperCase()}${verbWords.slice(1)} the ${tableWords} here, inside the action's transaction.`,
                `    const count = await this.${names.plural}.count();`,
                `    return ${output}.create({ count });`,
              ]
            : [
                `    const row = await this.${names.plural}.findOneOrFail({ id: input.${idField} });`,
                `    // ${verbWords.charAt(0).toUpperCase()}${verbWords.slice(1)} the ${words} here, inside the action's transaction.`,
                `    return ${output}.create(${view("row")});`,
              ];
  const summary =
    kind === "create"
      ? `add ${one}. \`POST\` by the endpoint convention`
      : kind === "update"
        ? `change ${one}'s fields. \`PATCH\` by the endpoint convention`
        : kind === "delete"
          ? `delete ${one}. \`DELETE\` by the endpoint convention`
          : kind === "collection"
            ? `${verbWords} the ${tableWords}. \`POST\` on the collection by the endpoint convention (the input names no ${words})`
            : `${verbWords} ${one}. \`PUT\` on the ${words} by the endpoint convention`;
  const idempotency =
    kind === "create"
      ? "A create is not idempotent by itself (POST): each call adds a row, so a client must send `Idempotency-Key`, and a retry with the same key and payload answers the first call's result."
      : kind === "collection"
        ? "Not idempotent by itself (POST); a client may send `Idempotency-Key`, and a retry with the same key and payload answers the first result."
        : "A client may send `Idempotency-Key`; a retry with the same key and payload answers the first result.";
  const handleDoc =
    kind === "create"
      ? `Stores the ${words} and answers it as stored.`
      : kind === "update"
        ? `Changes the fields given and answers the ${words} as stored.`
        : kind === "delete"
          ? "Deletes the row and says whether there was one."
          : kind === "collection"
            ? `Acts on the ${tableWords} (${verbWords}) and answers how many it acted on.`
            : `Loads the ${words} and answers it.`;
  const action = [
    contractHeader({
      purpose: `\`${pascal}Action\`, \`${identity}\`: ${summary}, and an MCP tool (its actors include a user and an agent).`,
      boundary: `single aggregate, inline \`handle\`; its permission is \`${className}Permissions.${verb.replaceAll(/_([a-z0-9])/g, (_, letter: string) => letter.toUpperCase())}\` (L2), derived from the key. \`${service}\` ${kind === "row" || kind === "collection" ? "reads the rows" : "writes the row"} inside the action's transaction.`,
      runtime: "node",
      contract: `${CONTRACT} ADR 0136 and ADR 0360 (decision 4: idempotency).`,
    }),
    `import { Action, type ActionContext, Idempotency } from "@stackra/actions";`,
    `import { ActorKind } from "@stackra/contracts";`,
    "",
    `import type { ${input} } from "#modules/${names.module}/schemas/${name}-input.schema";`,
    `import { ${output} } from "#modules/${names.module}/schemas/${name}-output.schema";`,
    `import type { ${service} } from "#modules/${names.module}/services/${names.stem}.service";`,
    "",
    "/**",
    ...wrap(idempotency, " * "),
    " */",
    `export class ${pascal}Action extends Action({`,
    `  key: ${JSON.stringify(key)},`,
    "  actors: [ActorKind.User, ActorKind.Agent],",
    `  idempotency: Idempotency.${kind === "create" ? "Required" : "Optional"},`,
    "}) {",
    `  private readonly ${names.plural}: ${service};`,
    "",
    "  /**",
    `   * @param ${names.plural} - ${kind === "row" || kind === "collection" ? "reads" : "writes"} the rows.`,
    "   */",
    `  constructor(${names.plural}: ${service}) {`,
    "    super();",
    `    this.${names.plural} = ${names.plural};`,
    "  }",
    "",
    `  /** ${handleDoc} */`,
    `  async handle(${kind === "collection" ? "_input" : "input"}: ${input}, _ctx: ActionContext): Promise<${output}> {`,
    ...body,
    "  }",
    "}",
    "",
  ].join("\n");

  // The test.
  const id = `${prefix}_01ja0000000000000000000001`;
  const sample = fields.map((field) => `${field.name}: ${sampleValue(field)}`);
  const stored = `Object.assign(new ${className}(), { id: ${names.camel}Id, createdAt${sample.map((entry) => `, ${entry}`).join("")} })`;
  const expected = `{ id: ${names.camel}Id${sample.map((entry) => `, ${entry}`).join("")}, createdAt }`;
  // The stand-in service records what it was asked and answers; it never throws (STA-3474).
  const behaviour =
    kind === "create"
      ? {
          title: "stores the fields and answers the row as stored",
          stub: [
            "    const created: object[] = [];",
            `    const ${names.plural} = {`,
            "      create: (data: object) => {",
            "        created.push(data);",
            `        return Object.assign(new ${className}(), { id: ${names.camel}Id, createdAt }, data);`,
            "      },",
            `    } as unknown as ${service};`,
          ],
          call: `${input}.create({${sample.length > 0 ? ` ${sample.join(", ")} ` : ""}})`,
          checks: [
            `    expect(created).toEqual([{${sample.length > 0 ? ` ${sample.join(", ")} ` : ""}}]);`,
            `    expect({ ...output }).toEqual(${expected});`,
          ],
        }
      : kind === "update"
        ? {
            title: "changes the row by its public id and answers it as stored",
            stub: [
              "    const changes: object[] = [];",
              `    const ${names.plural} = {`,
              "      update: async (where: object, data: object) => {",
              "        changes.push({ where, data });",
              `        return Object.assign(${stored}, data);`,
              "      },",
              `    } as unknown as ${service};`,
            ],
            call: `${input}.create({ ${idField}: ${names.camel}Id })`,
            checks: [
              `    expect(changes).toEqual([{ where: { id: ${names.camel}Id }, data: {} }]);`,
              `    expect({ ...output }).toEqual(${expected});`,
            ],
          }
        : kind === "delete"
          ? {
              title: "deletes the row by its public id and says it did",
              stub: [
                "    const deletes: object[] = [];",
                `    const ${names.plural} = {`,
                "      delete: async (where: object) => {",
                "        deletes.push(where);",
                "        return 1;",
                "      },",
                `    } as unknown as ${service};`,
              ],
              call: `${input}.create({ ${idField}: ${names.camel}Id })`,
              checks: [
                `    expect(deletes).toEqual([{ id: ${names.camel}Id }]);`,
                `    expect({ ...output }).toEqual({ id: ${names.camel}Id, deleted: true });`,
              ],
            }
          : kind === "collection"
            ? {
                title: `answers how many ${tableWords} it acted on`,
                stub: [
                  `    const ${names.plural} = {`,
                  "      count: async () => 3,",
                  `    } as unknown as ${service};`,
                ],
                call: `${input}.create({})`,
                checks: ["    expect({ ...output }).toEqual({ count: 3 });"],
              }
            : {
                title: "loads the row by its public id and answers it",
                stub: [
                  "    const asked: object[] = [];",
                  `    const ${names.plural} = {`,
                  "      findOneOrFail: async (where: object) => {",
                  "        asked.push(where);",
                  `        return ${stored};`,
                  "      },",
                  `    } as unknown as ${service};`,
                ],
                call: `${input}.create({ ${idField}: ${names.camel}Id })`,
                checks: [
                  `    expect(asked).toEqual([{ id: ${names.camel}Id }]);`,
                  `    expect({ ...output }).toEqual(${expected});`,
                ],
              };
  // The delete and collection tests build no row, so they need neither the model nor the fixed ids of one.
  const rows = kind !== "delete" && kind !== "collection";
  const test = [
    contractHeader({
      purpose: `unit tests of \`${pascal}Action\`: the \`${key}\` action for users and agents, which ${behaviour.title}.`,
      boundary: `test only; the action is called directly with a stand-in ${words} service and a fake action context. The pipeline's permission, idempotency and transaction are the pipeline's own tests.`,
      runtime: "node (vitest)",
      contract: "ADR 0022 (test placement); ADR 0098; ADR 0294 (the v3 shape).",
    }),
    `import { fakeActionContext } from "@stackra/actions/testing";`,
    `import { kindOf } from "@stackra/container";`,
    kind === "collection"
      ? `import { ActorKind } from "@stackra/contracts";`
      : `import { ActorKind, type PublicId } from "@stackra/contracts";`,
    `import { describe, expect, it } from "@stackra/testing";`,
    "",
    `import { ${pascal}Action } from "#modules/${names.module}/actions/${name}.action";`,
    ...(rows
      ? [`import { ${className} } from "#modules/${names.module}/models/${names.stem}.model";`]
      : []),
    `import { ${input} } from "#modules/${names.module}/schemas/${name}-input.schema";`,
    `import type { ${service} } from "#modules/${names.module}/services/${names.stem}.service";`,
    "",
    ...(kind === "collection"
      ? []
      : [`const ${names.camel}Id = ${JSON.stringify(id)} as PublicId<${JSON.stringify(prefix)}>;`]),
    ...(rows ? [`const createdAt = new Date("2026-01-01T00:00:00.000Z");`] : []),
    ...(kind === "collection" ? [] : [""]),
    `/** The ${key} action. */`,
    `describe(${pascal}Action, () => {`,
    "  /** Its key and actors are what gen derives the route, permission and tool from. */",
    `  it(${JSON.stringify(`is the ${key} action for users and agents`)}, () => {`,
    `    expect(kindOf(${pascal}Action)?.options).toMatchObject({`,
    `      key: ${JSON.stringify(key)},`,
    "      actors: [ActorKind.User, ActorKind.Agent],",
    "    });",
    "  });",
    "",
    `  it(${JSON.stringify(behaviour.title)}, async () => {`,
    ...behaviour.stub,
    "",
    `    const output = await new ${pascal}Action(${names.plural}).handle(`,
    `      ${behaviour.call},`,
    "      fakeActionContext(),",
    "    );",
    "",
    ...behaviour.checks,
    "  });",
    "});",
    "",
  ].join("\n");

  return [
    { path: `${folder}/actions/${name}.action.ts`, content: action },
    { path: `${folder}/schemas/${name}-input.schema.ts`, content: inputFile },
    { path: `${folder}/schemas/${name}-output.schema.ts`, content: outputFile },
    { path: `${folder}/actions/__tests__/${name}.action.test.ts`, content: test },
  ];
}
