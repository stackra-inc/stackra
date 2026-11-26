/**
 * Stackra file contract:
 * Purpose: `bigInt()`, the codec generated code writes for a field typed `bigint`: a whole number in the Postgres
 *          `bigint` range, decimal digit text on the wire (JSON has no 64-bit integer) and a `bigint` in code. `parse`
 *          decodes; `z.encode` encodes back to the digit text.
 * Boundary: decodes digit text with an optional `-`, a safe-integer JSON `number` (exact on every client) and a
 *           `bigint` (code-form values given to `X.create`). A number beyond `Number.MAX_SAFE_INTEGER` is refused,
 *           because it was rounded before it arrived, and a value outside the signed 64-bit range is refused, because
 *           the column cannot hold it. Authored code never calls it. A runtime path that writes JSON without the
 *           schema (an action's HTTP answer, the idempotency store, an outbox message) writes a `bigint` as the same
 *           digit text through `@stackra/contracts`' `jsonText`, so this codec reads it back.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: the shape compiler maps platform types; a non-JSON value is a codec, as a
 *                     `Date` is); ADR 0133 (decision 2, as amended 2026-11-26: `bigint` is a shape type); STA-1414.
 */
import { z } from "zod";

/** Digit text with an optional minus sign. */
const DIGITS = /^-?\d+$/;

/** The least value of a signed 64-bit Postgres `bigint`. */
const MIN = -(2n ** 63n);

/** The greatest value of a signed 64-bit Postgres `bigint`. */
const MAX = 2n ** 63n - 1n;

/**
 * A new codec between digit text and a `bigint`.
 *
 * @example
 * export const Counter$ = z.object({ total: bigInt() });
 * Counter$.parse({ total: "9007199254740993" }).total; // 9007199254740993n
 * z.encode(bigInt(), 9007199254740993n); // "9007199254740993"
 */
export function bigInt(): z.ZodCodec<
  z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBigInt]>,
  z.ZodBigInt
> {
  return z.codec(
    z.union([z.string().regex(DIGITS, "Expected a whole number as digits"), z.int(), z.bigint()]),
    z.bigint().min(MIN).max(MAX),
    {
      decode: (wire) => BigInt(wire),
      encode: (value) => value.toString(),
    },
  );
}
