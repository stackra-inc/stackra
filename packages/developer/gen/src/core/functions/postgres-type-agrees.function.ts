/**
 * Stackra file contract:
 * Purpose: `postgresTypeAgrees`, whether a migrated column type satisfies the type the model's field maps to: `text`
 *          agrees with `text`, `citext` and any `varchar(n)`; `integer` with `smallint` and `integer`; `numeric` with
 *          `numeric` of any precision and scale; any other type (`bigint`, `double precision`) only with itself.
 * Boundary: pure. The families exist because a model field says "text" or "whole number" and the migration chooses the
 *           length or width; the comparison is for a different type, not a different size. A width the field's
 *           JavaScript value cannot hold exactly is a different type: an `@Int` number over a `bigint` column, or an
 *           `@Num` number over `numeric` or `real`, disagrees, and the fix is a `bigint` or `Decimal` field (STA-1414).
 *           shortcut: `varchar(33)` is exact, so a public id column of another length is reported; tighten the
 *           families if a migration legitimately differs.
 * Runtime: isomorphic
 * Governing contract: ADR 0159 (the migration owns lengths); ADR 0135; STA-1808; ADR 0133 (decision 2, as amended
 *                     2026-11-26).
 */
import { normalizePostgresType } from "#core/functions/normalize-postgres-type.function";

/** The migrated types a family accepts. */
const FAMILIES: Readonly<Record<string, RegExp>> = {
  text: /^(text|citext|varchar(\(\d+\))?)$/,
  integer: /^(smallint|integer)$/,
  numeric: /^numeric(\(\d+(, \d+)?\))?$/,
};

/**
 * Whether `actual` (a migrated column's type) satisfies `expected` (the map's type).
 *
 * @example
 * postgresTypeAgrees("text", "character varying(120)"); // true
 * postgresTypeAgrees("varchar(33)", "text"); // false
 */
export function postgresTypeAgrees(expected: string, actual: string): boolean {
  const type = normalizePostgresType(actual);
  const family = FAMILIES[expected];
  return family === undefined ? type === expected : family.test(type);
}
