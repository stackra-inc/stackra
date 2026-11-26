/**
 * Stackra file contract:
 * Purpose: `BigIntegerType`, the ORM column type of a `bigint` field: a Postgres `bigint` read as a JavaScript
 *          `bigint`, so a count, a sequence or a ledger position past 2^53 is never rounded. Gen's entity metadata
 *          writes `{ type: BigIntegerType }` for each `bigint` field of a model.
 * Boundary: a MikroORM custom type over the ORM's `BigIntType` in bigint mode. On write it takes a `bigint` (or a
 *           safe-integer `number` or digit text a query may pass) and refuses a value outside the signed 64-bit range,
 *           an unsafe or fractional `number` and any other text, instead of letting Postgres refuse or round it.
 * Runtime: node
 * Governing contract: ADR 0133 (decision 2, as amended 2026-11-26: `bigint` is a shape type stored as `bigint`);
 *                     ADR 0159; STA-1414.
 */
import { BigIntType } from "@mikro-orm/core";

/** The least value of a signed 64-bit Postgres `bigint`. */
const MIN = -(2n ** 63n);

/** The greatest value of a signed 64-bit Postgres `bigint`. */
const MAX = 2n ** 63n - 1n;

/** Digit text with an optional minus sign. */
const DIGITS = /^-?\d+$/;

/** `value` as a `bigint` in the column's range, or a `RangeError`. */
function exact(value: bigint | number | string): bigint {
  const whole =
    typeof value === "bigint"
      ? value
      : typeof value === "number" && Number.isSafeInteger(value)
        ? BigInt(value)
        : typeof value === "string" && DIGITS.test(value)
          ? BigInt(value)
          : undefined;
  if (whole === undefined)
    throw new RangeError(`bigint: ${String(value)} is not a whole number that converts exactly`);
  if (whole < MIN || whole > MAX)
    throw new RangeError(`bigint: ${whole} is outside the signed 64-bit range of the column`);
  return whole;
}

/**
 * The `bigint` column of a whole number past 2^53.
 *
 * @example
 * position: { type: BigIntegerType },
 */
export class BigIntegerType extends BigIntType<"bigint"> {
  constructor() {
    super("bigint");
  }

  /** The value as the decimal text Postgres reads. */
  override convertToDatabaseValue(value: bigint | null | undefined): string | null | undefined {
    return value === null || value === undefined ? value : exact(value).toString();
  }
}
