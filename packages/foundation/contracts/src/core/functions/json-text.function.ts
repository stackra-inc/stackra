/**
 * Stackra file contract:
 * Purpose: `jsonText`, the one JSON serialisation of a runtime value that may hold a `bigint`: every `bigint`, at any
 *          depth, is written as its decimal digit text, the wire form of `@stackra/validation`'s `bigInt()` codec, so
 *          the codec reads it back exactly. The HTTP answer of an action (`serveGuardedCall`), the output an
 *          idempotency store keeps and the payload of an outbox message share it, so a `bigint` field answers,
 *          replays and travels the same way instead of throwing in `JSON.stringify` (STA-1414).
 * Boundary: pure; `JSON.stringify` with a replacer, so everything else is JSON's own (`toJSON`, a `Date` as ISO text,
 *           `undefined` fields left out). A top-level `undefined` is written as `null`, so the result is always text.
 * Runtime: isomorphic
 * Governing contract: ADR 0133 (decision 2, as amended 2026-11-26: `bigint` is a shape type, digit text on the wire);
 *                     ADR 0294 (decision 26: a non-JSON value is a codec); STA-1414.
 */

/** The replacer: a `bigint` as its digit text. */
function bigintAsText(_key: string, value: unknown): unknown {
  return typeof value === "bigint" ? value.toString() : value;
}

/**
 * `value` as JSON text, every `bigint` in it as its digit text.
 *
 * @example
 * jsonText({ position: 9007199254740993n, at: new Date(0) });
 * // '{"position":"9007199254740993","at":"1970-01-01T00:00:00.000Z"}'
 */
export function jsonText(value: unknown): string {
  return JSON.stringify(value ?? null, bigintAsText);
}
