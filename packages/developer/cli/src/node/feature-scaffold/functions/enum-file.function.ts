/**
 * Stackra file contract:
 * Purpose: `enumFile(field, modelWords)`, the `Enum.of` file of an `enum(<a>|<b>)` field (STA-3474): the codes as
 *          cases (`Draft: "draft"`), each with its doc, and the type of the same name, at the path its `typeImport`
 *          names (`#modules/orders/enums/order-status.enum` is `src/modules/orders/enums/order-status.enum.ts`).
 * Boundary: pure; returns the file, or undefined for a field that is not an enum. The scaffold writes it only when
 *           the module has no such file yet.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 26: `Enum.of`, never the `enum` keyword); ADR 0231 (snake_case codes);
 *                     ADR 0305 (one declaration per file).
 */
import { pascalCase } from "@stackra/support";

import { article } from "#node/feature-scaffold/functions/article.function";
import { contractHeader } from "#node/feature-scaffold/functions/contract-header.function";
import type { FeatureField } from "#node/feature-scaffold/types/feature-field.type";
import type { TemplateFile } from "#node/types/template-file.type";

/**
 * The enum file of `field`.
 *
 * @param field - a field `parseFields` read from `<name>:enum(<a>|<b>)`.
 * @param modelWords - the model in words (`price list`), for the docs.
 * @example
 * enumFile(parseFields("status:enum(draft|sent)", owner)[0], "order")?.path;
 * // "src/modules/orders/enums/order-status.enum.ts"
 */
export function enumFile(field: FeatureField, modelWords: string): TemplateFile | undefined {
  const { enumValues, typeImport } = field;
  if (enumValues === undefined || typeImport === undefined) return undefined;
  const name = typeImport.name;
  const words = field.column.replaceAll("_", " ");
  const owner = `${article(modelWords)} ${modelWords}`;
  const content = [
    contractHeader({
      purpose: `\`${name}\`, the ${words} of ${owner}: ${enumValues.map((code) => `\`${code}\``).join(", ")}.`,
      boundary:
        "an `Enum.of` value plus the type of the same name; codes are snake_case and never shown as words. A code once stored is renamed only by a migration.",
      runtime: "isomorphic",
      contract: "ADR 0294 (decision 26); ADR 0231 (snake_case codes).",
    }),
    `import { Enum } from "@stackra/contracts";`,
    "",
    `/** The ${words} of ${owner}. */`,
    `export const ${name} = Enum.of({`,
    ...enumValues.flatMap((code) => [
      `  /** The ${code.replaceAll("_", " ")} ${words}. */`,
      `  ${pascalCase(code)}: ${JSON.stringify(code)},`,
    ]),
    "});",
    "",
    "/** One of the codes above. */",
    `export type ${name} = Enum.Value<typeof ${name}>;`,
    "",
  ].join("\n");
  return { path: `${typeImport.from.replace(/^#modules\//, "src/modules/")}.ts`, content };
}
