/**
 * Stackra file contract:
 * Purpose: `envelopeDetails(details, classified?)`, what a refusal's details become on the wire (the envelope's and the
 *          problem's `details`): the allow-list of shapes a client can act on, then `@stackra/logger`'s `redact`.
 *          - Kept: strings, booleans, finite numbers, `null`, a bigint (as its decimal string), a valid `Date` (as its
 *            ISO string), a value with `toJSON()` (as what it returns, a value object such as money), and arrays and
 *            plain objects of these, down to `ENVELOPE_DETAILS_DEPTH`.
 *          - Dropped: functions, symbols, `undefined`, `NaN` and infinities, errors, class instances without
 *            `toJSON()` (a model, a request, a `Map`) and anything deeper than the limit, so a raw input, a record or a
 *            stack never reaches a client by being set on a refusal.
 *          - Then masked by `redact`: fields by name (`password`, `token`, `email`, `phone`, `address`, ... the
 *            logger's list), the fields the refusal class marks `@Classified` (`classified`), and secret shapes inside
 *            any string (bearer tokens, JWTs, API keys, URL credentials).
 * Boundary: pure; returns a new object and never changes the refusal. `refusal.details` stays the raw fields for
 *           server code (a log line, a test, a handler that reads them); only the envelope is redacted.
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (amendment of 2026-12-09: details are redacted before they leave); ADR 0140 (the
 *                     envelope's `details`); ADR 0147 (decision 1: redaction); ADR 0134 (classification).
 */
import { redact } from "@stackra/logger";

import { ENVELOPE_DETAILS_DEPTH } from "#core/constants/envelope-details-depth.constant";

/** What a masked detail is replaced with: the logger's mask, so a reader learns one word for both. */
const MASK = "[redacted]";

/** What `shape` returns for a value the allow-list drops. */
const DROP: unique symbol = Symbol("drop");

/** `value` in an allowed shape, or `DROP`. */
function shape(value: unknown, depth: number): unknown {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : DROP;
  if (typeof value === "bigint") return value.toString();
  // functions, symbols and undefined: nothing a client can read
  if (typeof value !== "object") return DROP;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? DROP : value.toISOString();
  if (depth >= ENVELOPE_DETAILS_DEPTH || value instanceof Error) return DROP;
  if (Array.isArray(value))
    return value.map((item: unknown) => shape(item, depth + 1)).filter((item) => item !== DROP);
  const prototype = Object.getPrototypeOf(value) as object | null;
  if (prototype !== Object.prototype && prototype !== null) {
    // A value object says what it is on the wire; any other instance (a model, a request) never leaves.
    const toJSON = (value as { readonly toJSON?: unknown }).toJSON;
    if (typeof toJSON !== "function") return DROP;
    try {
      return shape((toJSON as () => unknown).call(value), depth + 1);
    } catch {
      return DROP;
    }
  }
  const copy: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    const kept = shape(item, depth + 1);
    if (kept !== DROP) copy[key] = kept;
  }
  return copy;
}

/**
 * The wire form of a refusal's details.
 *
 * @param details - the refusal's own fields (`refusal.details`).
 * @param classified - the field names the refusal class marks `@Classified`, masked like the logger's built-in list.
 * @example
 * envelopeDetails({ orderId: "ord_1", email: "a@b.co", request }); // { orderId: "ord_1", email: "[redacted]" }
 */
export function envelopeDetails(
  details: Readonly<Record<string, unknown>>,
  classified: readonly string[] = [],
): Record<string, unknown> {
  const shaped = shape(details, 0);
  if (typeof shaped !== "object" || shaped === null) return {};
  // A classified field is the class's own field, masked by its exact name (the logger's list matches name endings).
  const masked = Object.fromEntries(
    Object.entries(shaped).map(([key, value]) => [key, classified.includes(key) ? MASK : value]),
  );
  return redact(masked) as Record<string, unknown>;
}
