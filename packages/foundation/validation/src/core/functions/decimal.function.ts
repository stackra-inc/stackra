/**
 * Stackra file contract:
 * Purpose: `decimal()`, the schema generated code writes for a field typed `Decimal`: an exact decimal as its text on
 *          the wire and in code (`"12.50"`, `"-0.0254"`), with the output typed `Decimal` so `X$Check` holds.
 * Boundary: plain decimal text only: an optional `-`, digits and an optional fraction. An exponent (`1e3`), a sign
 *           `+`, spaces, `NaN`, `Infinity` and a JSON `number` are refused, because each either reads differently in
 *           Postgres `numeric` or has already lost exactness as a binary float. Precision and scale are the column's
 *           (the migration's, ADR 0159), so the value is not rounded here. Authored code never calls it.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: the shape compiler maps platform types); ADR 0133 (decision 2, as amended
 *                     2026-11-26: `Decimal` is a type); STA-1414.
 */
import type { Decimal } from "@stackra/contracts";
import { z } from "zod";
import type { ZodType } from "zod";

/** Plain decimal text: an optional minus sign, digits, and an optional fraction. */
const PLAIN_DECIMAL = /^-?\d+(?:\.\d+)?$/;

/**
 * A new schema of exact decimals as text.
 *
 * @example
 * export const TaxRate$ = z.object({ rate: decimal() });
 * TaxRate$.parse({ rate: "0.0500" }).rate; // "0.0500"
 */
export function decimal(): ZodType<Decimal, string> {
  return z
    .string()
    .regex(PLAIN_DECIMAL, "Expected a plain decimal such as 12.50") as unknown as ZodType<
    Decimal,
    string
  >;
}
