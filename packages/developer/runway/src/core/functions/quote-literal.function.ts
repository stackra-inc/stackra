/**
 * Stackra file contract:
 * Purpose: `quoteLiteral`, a SQL string literal, single-quoted with its quotes doubled (ADR 0544).
 *          A value holding a backslash becomes an escape-string literal (`E'…'`) with its backslashes doubled too,
 *          as Postgres' own `quote_literal` does, so the literal reads the same whatever
 *          `standard_conforming_strings` is set to.
 * Boundary: pure; the caller never logs a literal that holds a secret (passwords are sent only as SCRAM verifiers).
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 7 and 8; proposed, STA-3616).
 */
import { refuseNul } from "#core/functions/refuse-nul.function";

/**
 * A string literal, single-quoted with its quotes doubled.
 *
 * A backslash is doubled and the literal gets the `E` prefix, so a server with `standard_conforming_strings` off
 * cannot read `\'` as an escaped quote and end the literal early.
 *
 * @throws RunwayInvalidError when it holds a NUL byte.
 * @example
 * quoteLiteral("managed-by: runway main-db"); // 'managed-by: runway main-db'
 * quoteLiteral("it's"); // 'it''s'
 * quoteLiteral("a\\b"); // E'a\\b'
 */
export function quoteLiteral(value: string): string {
  refuseNul(value, "literal");
  const quoted = value.replaceAll("'", "''");
  // Same rule as Postgres' quote_literal: only a value with a backslash needs the escape-string form.
  return value.includes("\\") ? `E'${quoted.replaceAll("\\", "\\\\")}'` : `'${quoted}'`;
}
