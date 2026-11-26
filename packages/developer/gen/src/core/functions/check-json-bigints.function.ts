/**
 * Stackra file contract:
 * Purpose: `checkJsonBigints`, the gen check `bigint_in_json`: a model field (or a model addition's) stored as a JSON
 *          column (`jsonb`: an array, a record, a nested shape or a union of shapes) that holds a `bigint` anywhere
 *          inside it is refused. The entity metadata types such a field as the ORM's `json`, which writes it with
 *          `JSON.stringify`, and that throws on a `bigint`, so the model would fail at its first flush (STA-1414).
 * Boundary: pure. Walks arrays, records, the member's own nested shapes (and the shapes they extend) and unions of
 *           shapes, each shape once; a shipped or hatch type is not looked into. A top-level `bigint` field is its own
 *           `bigint` column (`BigIntegerType`) and passes; so does a relation. Only models are checked: a `bigint` in
 *           an action's input or output travels as digit text (`bigInt()`, `jsonText`).
 *           shortcut: refused, not encoded; a JSON column type that encodes through the field's schema would lift it.
 * Runtime: isomorphic
 * Governing contract: ADR 0133 (decision 2, as amended 2026-11-26: `bigint` is a shape type stored as `bigint`); ADR
 *                     0294 (decision 22: a finding carries its fix); STA-1414.
 */
import type { GenError } from "#core/types/gen-error.type";
import type { MemberIR } from "#core/types/member-ir.type";
import type { TypeDesc } from "#core/types/type-desc.type";

/** The shape kinds whose fields are columns of a table. */
const TABLE_KINDS: ReadonlySet<string> = new Set(["model", "model_addition"]);

/**
 * The `bigint_in_json` errors of `ir`.
 *
 * @example
 * checkJsonBigints(ir).map((error) => error.code); // ["bigint_in_json"]
 */
export function checkJsonBigints(ir: MemberIR): GenError[] {
  /** Whether the member's shape `module`/`name`, or one it extends, has a field that holds a bigint. */
  const shapeHolds = (module: string, name: string, seen: Set<string>): boolean => {
    const key = `${module}#${name}`;
    if (seen.has(key)) return false;
    seen.add(key);
    const shape = ir.shapes.find((entry) => entry.module === module && entry.name === name);
    if (shape === undefined) return false;
    return (
      shape.fields.some((field) => holds(field.type, seen)) ||
      (shape.base?.kind === "member" && shapeHolds(shape.base.module, shape.base.name, seen))
    );
  };
  /** Whether `type` is, or holds, a bigint. */
  const holds = (type: TypeDesc, seen: Set<string>): boolean => {
    switch (type.kind) {
      case "bigint": {
        return true;
      }
      case "array": {
        return holds(type.element, seen);
      }
      case "record": {
        return holds(type.value, seen);
      }
      case "schema": {
        return shapeHolds(type.module, type.name, seen);
      }
      case "union": {
        return type.members.some((member) => shapeHolds(member.module, member.name, seen));
      }
      default: {
        return false;
      }
    }
  };
  return ir.shapes
    .filter((shape) => TABLE_KINDS.has(shape.kind))
    .flatMap((shape) =>
      shape.fields
        .filter(
          (field) =>
            field.type.kind !== "bigint" &&
            !shape.relations.includes(field.name) &&
            holds(field.type, new Set()),
        )
        .map((field) => ({
          code: "bigint_in_json",
          file: shape.file,
          line: 0,
          column: 0,
          subject: shape.name,
          message: `${shape.name}.${field.name} is a JSON column that holds a bigint, which the ORM writes with JSON.stringify, so its first flush would throw`,
          fix: "store each bigint in a column of its own (a field typed `bigint` over `t.bigint`, or a child model for a list), or type the nested value `Decimal` or `@Int number` when it fits",
        })),
    );
}
