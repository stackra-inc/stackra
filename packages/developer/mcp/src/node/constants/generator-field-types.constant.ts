/**
 * Stackra file contract:
 * Purpose: `GENERATOR_FIELD_TYPES`, how each field type a generator takes is written: its TypeScript type, the
 *          `@stackra/validation` decorator gen compiles to the rule (a number must say whole or decimal, so
 *          `shape_number_kind` never fires), and the migration column that stores it.
 * Boundary: data only. A string's column length is its `max` (default 255); a decimal is stored as numeric(12, 2).
 * Runtime: node
 * Governing contract: ADR 0294 (shapes: the type plus the decorator is the rule); ADR 0159 (migrations); STA-3294
 *                     question 7.
 */

/** One field type's spelling in a shape, its decorator and its column. */
type FieldType = {
  /** The TypeScript type of the property. */
  readonly ts: string;

  /** The decorator from `@stackra/validation`, without its options, or none. */
  readonly decorator?: "Str" | "Int" | "Num";

  /** The `Blueprint` call that adds the column, given the column name and, for a string, its length. */
  readonly column: (name: string, max: number) => string;
};

/** The field types, by the name a generator's input uses. */
export const GENERATOR_FIELD_TYPES: Readonly<Record<string, FieldType>> = {
  string: { ts: "string", decorator: "Str", column: (name, max) => `string("${name}", ${max})` },
  integer: { ts: "number", decorator: "Int", column: (name) => `integer("${name}")` },
  decimal: { ts: "number", decorator: "Num", column: (name) => `decimal("${name}", 12, 2)` },
  boolean: { ts: "boolean", column: (name) => `boolean("${name}")` },
  date: { ts: "Date", column: (name) => `timestamp("${name}")` },
};
