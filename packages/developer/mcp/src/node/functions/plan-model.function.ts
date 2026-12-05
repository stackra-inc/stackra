/**
 * Stackra file contract:
 * Purpose: `planModel(member, input, tableName)`, the plan of `generate_model`: `models/<name>.model.ts` and the
 *          module's next migration, `database/migrations/NNNN-create-<table>.migration.ts`, which creates the table gen
 *          derives for the class (gen's own `tableName`, so the model and its migration agree). A model is
 *          tenant-owned (`BelongsToTenant`, row-level security) unless the call says `tenancy: false`; global is
 *          never inferred, since gen takes `Model.global` as a decision and would never flag it later. A tenant-owned
 *          model in a member whose `dependencies` lack `@stackra/tenancy` adds it there, always as `catalog:stackra`
 *          (the app catalog's spec, never a copied pin), one line in the plan and its diff. A missing module is created only with `createModule`, else refused.
 *          Notes name the packages the member still has to declare.
 * Boundary: reads the module's folders for the next number and the member's `package.json`; writes nothing. Without
 *           `tableName` it refuses (`table_name_unavailable`) rather than guess a plural gen would not derive.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 20: model key and table); ADR 0159; ADR 0321; STA-3294 question 7 (review H1,
 *                     M3).
 */
import { join } from "node:path";

import { kebabCase, snakeCase } from "@stackra/support";

import { addDependency } from "#node/functions/add-dependency.function";
import { migrationFile } from "#node/functions/migration-file.function";
import { memberNotes } from "#node/functions/member-notes.function";
import { modelFile } from "#node/functions/model-file.function";
import { nextMigrationNumber } from "#node/functions/next-migration-number.function";
import { planModuleFolder } from "#node/functions/plan-module-folder.function";
import type { GeneratorInput } from "#node/types/generator-input.type";
import type { GeneratorMember } from "#node/types/generator-member.type";
import type { GeneratorPlan } from "#node/types/generator-plan.type";

/**
 * The model's plan.
 *
 * @param member - the resolved member.
 * @param input - the checked input.
 * @param tableName - gen's `tableName`, or undefined when the host passed none.
 * @example
 * planModel(member, { member: "example", module: "notes", name: "Note", prefix: "not" }, tableName);
 */
export function planModel(
  member: GeneratorMember,
  input: GeneratorInput<"model">,
  tableName: ((module: string, className: string) => string) | undefined,
): GeneratorPlan {
  if (tableName === undefined)
    return {
      refusal: {
        code: "table_name_unavailable",
        message: "The model generator needs gen's table naming, and this host passed none.",
        fix: "Run `stackra make model` or the `generate_model` tool of `stackra mcp`, which pass it.",
      },
    };
  const moduleFolder = planModuleFolder(member, input.module, input.createModule === true);
  if ("refusal" in moduleFolder) return moduleFolder;
  // Tenant-owned unless the call chose global: a fail-closed default (review H1).
  const owned = input.tenancy !== false;
  // A runtime dependency: a devDependencies entry alone is not enough for the running service (review R4).
  const addsTenancy = owned && !member.runtimeDependencies.has("@stackra/tenancy");
  const qualified = tableName(snakeCase(input.module), input.name);
  const table = qualified.slice(qualified.indexOf(".") + 1);
  const folder = `src/modules/${input.module}`;
  const number = nextMigrationNumber(join(member.root, folder, "database", "migrations"));
  const migration = `${folder}/database/migrations/${number}-create-${kebabCase(table)}.migration.ts`;
  const fields = input.fields ?? [];
  return {
    files: [
      ...moduleFolder.files,
      ...(addsTenancy
        ? [
            {
              path: "package.json",
              status: "update" as const,
              previous: member.manifest,
              content: addDependency(member.manifest, "@stackra/tenancy", "catalog:stackra"),
            },
          ]
        : []),
      {
        path: `${folder}/models/${kebabCase(input.name)}.model.ts`,
        status: "create",
        content: modelFile({
          folder: input.module,
          name: input.name,
          prefix: input.prefix,
          owned,
          fields,
          ...(input.description === undefined ? {} : { description: input.description }),
          table: qualified,
          migration,
        }),
      },
      {
        path: migration,
        status: "create",
        content: migrationFile({
          folder: input.module,
          model: input.name,
          prefix: input.prefix,
          owned,
          fields,
          table,
        }),
      },
    ],
    notes: [
      ...(addsTenancy
        ? [
            "package.json now declares @stackra/tenancy for the tenant-owned model; run the install before gen " +
              "can resolve it (gen refuses until then).",
          ]
        : []),
      ...memberNotes(
        member,
        [
          "@stackra/database",
          "@stackra/model",
          ...(fields.some((field) => ["string", "integer", "decimal"].includes(field.type))
            ? ["@stackra/validation"]
            : []),
          // Gen compiles the model's shape into `.stackra/gen/schemas/`, which imports zod.
          "zod",
        ],
        false,
      ),
    ],
  };
}
