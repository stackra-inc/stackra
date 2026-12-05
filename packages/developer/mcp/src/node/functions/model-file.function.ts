/**
 * Stackra file contract:
 * Purpose: `modelFile(model)`, the `models/<name>.model.ts` the model generator writes: the class extending
 *          `Model.with(HasPublicId(prefix), BelongsToTenant, Timestamps)` for a tenant-owned model or
 *          `Model.global(HasPublicId(prefix), Timestamps)` for a global one (so `model_tenancy_missing` never fires),
 *          and one decorated property per field. The heritage call stays on one line when it fits in 100 columns and
 *          is broken one trait per line otherwise, as the formatter writes it.
 * Boundary: pure. The key (`<module>.<snake name>`), the table and the public id prefix are named in the header only;
 *           gen derives them from the folder and the class.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4 and 20); ADR 0321 and 0323 (`BelongsToTenant`); ADR 0305 (one declaration
 *                     per file); STA-3294 question 7.
 */
import { snakeCase } from "@stackra/support";

import { contractHeader } from "#node/functions/contract-header.function";
import { docComment } from "#node/functions/doc-comment.function";
import { fieldLines } from "#node/functions/field-lines.function";
import { fieldWords } from "#node/functions/field-words.function";
import { importBlock } from "#node/functions/import-block.function";
import { sentence } from "#node/functions/sentence.function";
import type { GeneratorField } from "#node/types/generator-field.type";

/**
 * The text of a model file.
 *
 * @param model - the module folder, class, prefix, tenancy, fields, description, table and migration path.
 * @example
 * modelFile({ folder: "notes", name: "Note", prefix: "not", owned: true, fields: [], table: "notes.notes", migration: "…" });
 */
export function modelFile(model: {
  readonly folder: string;
  readonly name: string;
  readonly prefix: string;
  readonly owned: boolean;
  readonly fields: readonly GeneratorField[];
  readonly description?: string;
  readonly table: string;
  readonly migration: string;
}): string {
  const module = snakeCase(model.folder);
  const { lines, decorators } = fieldLines(model.fields);
  const traits = model.owned
    ? [`HasPublicId("${model.prefix}")`, "BelongsToTenant", "Timestamps"]
    : [`HasPublicId("${model.prefix}")`, "Timestamps"];
  const base = model.owned ? "Model.with" : "Model.global";
  const opening = `export class ${model.name} extends ${base}(${traits.join(", ")}) {`;
  const heritage =
    opening.length <= 100
      ? [opening]
      : [
          `export class ${model.name} extends ${base}(`,
          ...traits.map((trait) => `  ${trait},`),
          ") {",
        ];
  const what = sentence(model.description ?? `A ${fieldWords(model.name)} record`);
  // An empty class closes on its opening line (`… {}`), as the formatter writes it.
  const body =
    lines.length === 0
      ? [...heritage.slice(0, -1), `${heritage.at(-1) ?? ""}}`]
      : [...heritage, ...lines, "}"];
  return [
    contractHeader({
      purpose:
        `\`${model.name}\`, a model of the ${module} module: ${what} Key \`${module}.${snakeCase(model.name)}\`, ` +
        `table \`${model.table}\`, public ids \`${model.prefix}_…\`.`,
      boundary: model.owned
        ? "data and the rules of its fields. Tenant-owned through `BelongsToTenant`: the row carries `tenant_id` " +
          "from the running call, never from input, and the database forces a row-level policy on it, so another " +
          `tenant's rows stay invisible. Its table is created by \`${model.migration}\`.`
        : "data and the rules of its fields. Global by design (`Model.global`): one table shared by every tenant, " +
          `with no tenant column. Its table is created by \`${model.migration}\`.`,
      runtime: "node",
      contract: model.owned
        ? "ADR 0294 (decisions 4 and 20); ADR 0321 (`BelongsToTenant`); ADR 0305 (one declaration per file). " +
          "Written by `stackra make model`."
        : "ADR 0294 (decisions 4 and 20); ADR 0305 (one declaration per file). Written by `stackra make model`.",
    }),
    importBlock(
      {
        "@stackra/model": ["HasPublicId", "Model", "Timestamps"],
        "@stackra/tenancy/node": model.owned ? ["BelongsToTenant"] : [],
        "@stackra/validation": decorators,
      },
      {},
    ) + [...docComment(what, ""), ...body, ""].join("\n"),
  ].join("\n");
}
