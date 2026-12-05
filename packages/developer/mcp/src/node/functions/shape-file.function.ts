/**
 * Stackra file contract:
 * Purpose: `shapeFile(shape)`, a `schemas/<name>.schema.ts` the action and query generators write: a class extending
 *          `Schema` with the route's id parameter first when the route binds one (typed `PublicId<prefix>` when the
 *          resource's model names its prefix, else a string of at most 64 characters), then the given fields.
 *          Gen compiles the class to the call's input or output schema.
 * Boundary: pure; one shape per file (`two_declarations_in_file`). The tenant and the actor are never fields: they come
 *           from the call.
 * Runtime: node
 * Governing contract: ADR 0294 (shapes; as amended by programming model v3.1); ADR 0305 (one declaration per file);
 *                     STA-3294 question 7.
 */
import { contractHeader } from "#node/functions/contract-header.function";
import { docComment } from "#node/functions/doc-comment.function";
import { fieldLines } from "#node/functions/field-lines.function";
import { importBlock } from "#node/functions/import-block.function";
import type { GeneratorField } from "#node/types/generator-field.type";

/**
 * The text of a shape file.
 *
 * @param shape - the class name, its role in the call, the call's identity, the id parameter, the fields and the doc.
 * @example
 * shapeFile({ name: "GetNoteInput", role: "input", identity: "notes.note.get@1", id: { name: "noteId", prefix: "not" }, fields: [], doc: "Which note." });
 */
export function shapeFile(shape: {
  readonly name: string;
  readonly role: "input" | "output";
  readonly identity: string;
  readonly id?: { readonly name: string; readonly prefix?: string };
  readonly fields: readonly GeneratorField[];
  readonly doc: string;
}): string {
  const { lines, decorators } = fieldLines(shape.fields);
  const id = shape.id;
  const idLines =
    id === undefined
      ? []
      : [
          `  /** The record's public id, the \`:${id.name}\` parameter of the derived route. */`,
          ...(id.prefix === undefined ? ["  @Str({ max: 64 })"] : []),
          `  ${id.name}!: ${id.prefix === undefined ? "string" : `PublicId<"${id.prefix}">`};`,
        ];
  const body = [...idLines, ...(idLines.length > 0 && lines.length > 0 ? [""] : []), ...lines];
  const validation = new Set([
    "Schema",
    ...decorators,
    ...(id !== undefined && id.prefix === undefined ? ["Str"] : []),
  ]);
  return [
    contractHeader({
      purpose: `\`${shape.name}\`, the ${shape.role} of \`${shape.identity}\`.`,
      boundary:
        shape.role === "input"
          ? "a shape class in its own file; the rule is the type plus its decorator, which gen compiles to the " +
            "input schema. The tenant and the actor are never fields: they come from the call."
          : "a shape class in its own file; built with `create`, never `new`, and compiled by gen to the output " +
            "schema. Never the model itself, so no database column leaves the module.",
      runtime: "node",
      contract:
        "ADR 0294 (as amended by programming model v3.1); ADR 0305 (one declaration per file). Written by " +
        "`stackra make`.",
    }),
    importBlock(
      {
        "@stackra/contracts": id?.prefix === undefined ? [] : ["type PublicId"],
        "@stackra/validation": [...validation],
      },
      {},
    ) +
      [
        ...docComment(shape.doc, ""),
        ...(body.length === 0
          ? [`export class ${shape.name} extends Schema {}`]
          : [`export class ${shape.name} extends Schema {`, ...body, "}"]),
        "",
      ].join("\n"),
  ].join("\n");
}
