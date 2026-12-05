/**
 * Stackra file contract:
 * Purpose: `migrationFile(migration)`, the `database/migrations/NNNN-create-<table>.migration.ts` the model generator
 *          writes beside a new model: a `Migration` whose `up` creates the model's table with its public id, the
 *          tenant column and its forced row-level policy (`belongsToTenant()`, tenant-owned only), the timestamps and
 *          one commented column per field, plus a `(tenant_id, id)` index for a tenant's pages. A column call that
 *          would pass 100 columns is broken one call per line, as the formatter writes it.
 * Boundary: pure. The text is a frozen snapshot that imports only `@stackra/database` and names everything with a
 *           literal, as migrations must; it writes no policy by hand.
 * Runtime: node
 * Governing contract: ADR 0159 (migrations, as amended); ADR 0239 (equality on `tenant_id`); ADR 0294; STA-3294
 *                     question 7.
 */
import { pascalCase, snakeCase } from "@stackra/support";

import { DEFAULT_STRING_MAX } from "#node/constants/default-string-max.constant";
import { GENERATOR_FIELD_TYPES } from "#node/constants/generator-field-types.constant";
import { contractHeader } from "#node/functions/contract-header.function";
import { fieldWords } from "#node/functions/field-words.function";
import { sentence } from "#node/functions/sentence.function";
import type { GeneratorField } from "#node/types/generator-field.type";

/** The formatter's line width. */
const WIDTH = 100;

/**
 * The text of the create-table migration.
 *
 * @param migration - the module folder, the model class, its prefix, tenancy and fields, and the bare table name.
 * @example
 * migrationFile({ folder: "notes", model: "Note", prefix: "not", owned: true, fields: [], table: "notes" });
 */
export function migrationFile(migration: {
  readonly folder: string;
  readonly model: string;
  readonly prefix: string;
  readonly owned: boolean;
  readonly fields: readonly GeneratorField[];
  readonly table: string;
}): string {
  const indent = "      ";
  const columns = migration.fields.flatMap((field) => {
    const type = GENERATOR_FIELD_TYPES[field.type];
    if (type === undefined) return [];
    const head = `t.${type.column(snakeCase(field.name), field.max ?? DEFAULT_STRING_MAX)}`;
    const calls = [
      field.optional === true ? ".nullable()" : ".notNull()",
      `.comment(${JSON.stringify(sentence(field.description ?? `The ${fieldWords(field.name)}`))})`,
    ];
    const line = `${indent}${head}${calls.join("")};`;
    if (line.length <= WIDTH) return [line];
    return [
      `${indent}${head}`,
      ...calls.map((call, at) => `${indent}  ${call}${at === calls.length - 1 ? ";" : ""}`),
    ];
  });
  const className = `Create${pascalCase(migration.table)}Migration`;
  return [
    contractHeader({
      purpose:
        `the migration of the ${snakeCase(migration.folder)} module that creates \`${migration.table}\`, ` +
        `the table of \`${migration.model}\`.`,
      boundary:
        "a frozen snapshot that uses only `@stackra/database`; every name is a literal." +
        (migration.owned
          ? " `belongsToTenant()` adds `tenant_id`, enables and forces row-level security and writes the equality " +
            "policy; nothing here writes a policy by hand. The `(tenant_id, id)` index serves a tenant's pages."
          : " The table is global: it has no tenant column."),
      runtime: "node",
      contract: "ADR 0159 (as amended); ADR 0239; ADR 0294. Written by `stackra make model`.",
    }),
    'import { type Blueprint, Migration, type SchemaBuilder } from "@stackra/database";',
    "",
    `/** Creates the ${migration.table} table. */`,
    `export class ${className} extends Migration {`,
    `  /** Creates the table with its public id, ${migration.owned ? "tenant, " : ""}timestamps and fields. */`,
    "  up(schema: SchemaBuilder): void {",
    `    schema.create("${migration.table}", (t: Blueprint) => {`,
    `      t.hasPublicId("${migration.prefix}");`,
    ...(migration.owned ? ["      t.belongsToTenant();"] : []),
    "      t.timestamps();",
    ...columns,
    ...(migration.owned ? ['      t.index(["tenant_id", "id"]);'] : []),
    "    });",
    "  }",
    "}",
    "",
  ].join("\n");
}
