/**
 * Stackra file contract:
 * Purpose: `quoteLiteral`, a SQL string literal, single-quoted with its quotes doubled (ADR 0544).
 * Boundary: pure; the caller never logs a literal that holds a secret (passwords are sent only as SCRAM verifiers).
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 7 and 8; proposed, STA-3616).
 */
import { refuseNul } from "#core/functions/refuse-nul.function";

/**
 * A string literal, single-quoted with its quotes doubled.
 *
 * @throws RunwayInvalidError when it holds a NUL byte.
 * @example
 * quoteLiteral("managed-by: runway main-db"); // 'managed-by: runway main-db'
 * quoteLiteral("it's"); // 'it''s'
 */
export function quoteLiteral(value: string): string {
  refuseNul(value, "literal");
  return `'${value.replaceAll("'", "''")}'`;
}
