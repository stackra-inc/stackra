/**
 * Stackra file contract:
 * Purpose: `parseFields(spec, owner, subject)`, the fields of `--fields title:string,notes:text?,dueAt:timestamp?`:
 *          each `<name>:<type>`, `?` after the type for a nullable column. The name may be camelCase or snake_case;
 *          the property is camelCase and the column snake_case. `<name>:enum(<a>|<b>)` is an enum field (STA-3474):
 *          its type is `<Model><Field>` (`OrderStatus`), an `Enum.of` the scaffold writes in the module's `enums/`,
 *          and its column is `t.enum(<column>, [<codes>])`. `<name>:json` is a `jsonb` column typed `Json`. Each
 *          field's doc is a purpose sentence that names what it belongs to ("The title of the order."), so the
 *          property docs and column comments pass `doc-standard`, which reads a summary of fewer than three words as
 *          a label (ADR 0007, STA-3462).
 * Boundary: pure. Refuses an empty entry, a bad name, an unknown type, a name given twice, a name the scaffold
 *           writes itself (`id`, `createdAt`, `updatedAt`, `tenantId`), an enum with no codes, a repeated code or a
 *           code that is not snake_case (ADR 0231), and an enum field without the model it belongs to (`owner`).
 * Runtime: node
 * Governing contract: ADR 0294 (decision 20: snake_case columns; decision 26: `Enum.of`); ADR 0231 (snake_case
 *                     codes); ADR 0159 (explicit nullability).
 */
import { camelCase, kebabCase, pascalCase, snakeCase } from "@stackra/support";

import { CliUsageError } from "#node/errors/cli-usage.error";
import { FIELD_TYPES } from "#node/feature-scaffold/constants/field-types.constant";
import type { FeatureField } from "#node/feature-scaffold/types/feature-field.type";

/** A field name: camelCase or snake_case, starting with a letter. */
const NAME = /^[a-z][a-zA-Z0-9]*(_[a-z0-9]+)*$/;

/** The columns every scaffolded model has already. */
const RESERVED = new Set(["id", "created_at", "updated_at", "tenant_id"]);

/** An enum type as `--fields` writes it: `enum(draft|sent|paid)`. */
const ENUM = /^enum\(([^)]*)\)$/;

/** One enum code: snake_case, starting with a letter (ADR 0231). */
const CODE = /^[a-z][a-z0-9_]*$/;

/** The types a refusal lists, `enum(...)` with them. */
const TYPES = `${Object.keys(FIELD_TYPES).join(", ")}, enum(<a>|<b>)`;

/**
 * The fields of a `--fields` list; none when it is empty or absent.
 *
 * @param spec - the comma-separated `<name>:<type>[?]` list.
 * @param owner - the module and model the fields belong to, which name an enum field's type and file; without it an
 *                enum field is refused. Its class, in words, is what each field's doc names.
 * @param subject - what the fields belong to, in words (`order line`), when there is no `owner` to name it (a
 *                  migration given `--table`); `row` when neither is known.
 * @throws CliUsageError on a bad entry, an unknown type, a repeated or reserved name, or a bad enum.
 * @example
 * parseFields("title:string,dueAt:timestamp?").map((field) => field.column); // ["title", "due_at"]
 * parseFields("status:enum(draft|sent)", { module: "orders", className: "Order", stem: "order" })[0]?.type;
 * // "OrderStatus"
 * parseFields("title:string", undefined, "order")[0]?.doc; // "The title of the order."
 */
export function parseFields(
  spec: string | undefined,
  owner?: { readonly module: string; readonly className: string; readonly stem: string },
  subject?: string,
): readonly FeatureField[] {
  if (spec === undefined || spec.trim() === "") return [];
  // The words each doc names: the owner model's class (`OrderLine` -> `order line`), else the caller's subject.
  const belongsTo =
    owner === undefined ? (subject ?? "row") : snakeCase(owner.className).replaceAll("_", " ");
  const seen = new Set<string>();
  return spec.split(",").map((entry): FeatureField => {
    const [rawName = "", rawType = "", ...rest] = entry.trim().split(":");
    const nullable = rawType.endsWith("?");
    const typeName = nullable ? rawType.slice(0, -1) : rawType;
    if (!NAME.test(rawName) || rawType === "" || rest.length > 0)
      throw new CliUsageError(
        `--fields: "${entry.trim()}" is not <name>:<type>, such as title:string or due_at:timestamp?`,
      );
    const codes = ENUM.exec(typeName)?.[1];
    const type = FIELD_TYPES[typeName];
    if (type === undefined && codes === undefined)
      throw new CliUsageError(`--fields: "${typeName}" is not a type; one of ${TYPES}`);
    const column = snakeCase(rawName);
    if (RESERVED.has(column))
      throw new CliUsageError(`--fields: ${rawName} is written by the scaffold itself`);
    if (seen.has(column)) throw new CliUsageError(`--fields: ${rawName} is named twice`);
    seen.add(column);
    const name = camelCase(column);
    const words = column.replaceAll("_", " ");
    if (codes !== undefined) {
      const values = codes.split("|").map((code) => code.trim());
      if (values.length === 0 || values.some((code) => !CODE.test(code)))
        throw new CliUsageError(
          `--fields: ${rawName}'s codes are snake_case words separated by |, such as ${rawName}:enum(draft|sent|paid)`,
        );
      if (new Set(values).size !== values.length)
        throw new CliUsageError(`--fields: ${rawName} names a code twice`);
      if (owner === undefined)
        throw new CliUsageError(
          `--fields: ${rawName} is an enum, which belongs to a model: name the model (--model) whose module gets its enum`,
        );
      // The enum is the model's: `OrderStatus` in `enums/order-status.enum.ts`, one declaration per file.
      const enumName = `${owner.className}${pascalCase(column)}`;
      return {
        name,
        column,
        type: enumName,
        nullable,
        decorators: [],
        doc: `The ${words}: one of ${values.length === 1 ? values.join("") : `${values.slice(0, -1).join(", ")} or ${values.at(-1) ?? ""}`}.`,
        blueprint: `t.enum(${JSON.stringify(column)}, [${values.map((code) => JSON.stringify(code)).join(", ")}])`,
        typeImport: {
          name: enumName,
          from: `#modules/${owner.module}/enums/${owner.stem}-${kebabCase(column)}.enum`,
        },
        enumValues: values,
      };
    }
    // Refused above already; repeated so the type narrows without a cast.
    if (type === undefined)
      throw new CliUsageError(`--fields: "${typeName}" is not a type; one of ${TYPES}`);
    return {
      name,
      column,
      type: type.ts,
      nullable,
      decorators: type.decorator === undefined ? [] : [type.decorator],
      // "The title." is two words, which `doc-standard` refuses as a label; naming the owner makes it a sentence. A
      // flag already reads as one ("True when paid."), and an enum's doc lists its codes.
      doc: type.ts === "boolean" ? `True when ${words}.` : `The ${words} of the ${belongsTo}.`,
      blueprint: type.blueprint(column),
      ...(type.typeImport === undefined ? {} : { typeImport: type.typeImport }),
    };
  });
}
