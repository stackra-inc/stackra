/**
 * Stackra file contract:
 * Purpose: `ExactDecimalType`, the ORM column type of a `Decimal` field: a Postgres `numeric` read and written as its
 *          decimal text, never through a JavaScript `number`. Gen's entity metadata writes `{ type: ExactDecimalType }`
 *          for each `Decimal` field of a model.
 * Boundary: a MikroORM custom type over the ORM's `DecimalType` in string mode, which converts without a check; this
 *           refuses, in both directions, anything that is not plain decimal text (a `number`, an exponent, `NaN`,
 *           `Infinity`), so a value Postgres `numeric` would read differently, or a float that has already lost its
 *           exactness, never reaches the column or the model. Precision and scale are the migration's column (ADR
 *           0159); Postgres rounds a longer fraction to the column's scale. Change tracking compares the decimal text
 *           itself (leading integer zeros, trailing fraction zeros and the sign of zero aside), never through a
 *           `number`: the ORM's own comparison falls back to doubles when the entity metadata names no precision, which
 *           gen's never does, and would report a change past the 15th significant digit as none, so the update would
 *           never be flushed.
 * Runtime: node
 * Governing contract: ADR 0133 (decision 2, as amended 2026-11-26: `Decimal` is a type stored as `numeric`); ADR 0159;
 *                     STA-1414.
 */
import { DecimalType } from "@mikro-orm/core";
import type { Decimal } from "@stackra/contracts";

/** Plain decimal text: an optional minus sign, digits, and an optional fraction. */
const PLAIN_DECIMAL = /^-?\d+(?:\.\d+)?$/;

/**
 * The canonical text of a plain decimal: no leading integer zeros, no trailing fraction zeros, no `-0`. Anything else
 * (null, undefined, or a value `assertPlain` would refuse) is returned as it is, so it equals only itself.
 */
function canonical(value: unknown): unknown {
  if (typeof value !== "string" || !PLAIN_DECIMAL.test(value)) return value;
  const negative = value.startsWith("-");
  const [whole = "0", fraction = ""] = (negative ? value.slice(1) : value).split(".");
  const digits = whole.replace(/^0+(?=\d)/, "");
  const decimals = fraction.replace(/0+$/, "");
  const text = decimals === "" ? digits : `${digits}.${decimals}`;
  return negative && text !== "0" ? `-${text}` : text;
}

/** Refuses a value that is not plain decimal text; null and undefined pass for a nullable column. */
function assertPlain<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (typeof value !== "string" || !PLAIN_DECIMAL.test(value))
    throw new RangeError(
      `Decimal: ${typeof value === "string" ? JSON.stringify(value) : `a ${typeof value}`} is not plain decimal text`,
    );
  return value;
}

/**
 * The `numeric` column of an exact decimal.
 *
 * @example
 * rate: { type: ExactDecimalType },
 */
export class ExactDecimalType extends DecimalType<"string"> {
  constructor() {
    super("string");
  }

  /** The decimal text, as Postgres `numeric` reads it. */
  override convertToDatabaseValue(value: Decimal): string {
    return assertPlain(value);
  }

  /** The stored `numeric` as its decimal text. */
  override convertToJSValue(value: string): Decimal {
    return assertPlain(value === null || value === undefined ? value : String(value)) as Decimal;
  }

  /**
   * Whether two values are the same decimal, compared as exact text: `"12.5"` and `"12.500000000"` (the column's
   * padded read) are the same; `"0.10000000000000000001"` and `"0.1"` are not.
   */
  override compareValues(a: string, b: string): boolean {
    return canonical(a) === canonical(b);
  }
}
