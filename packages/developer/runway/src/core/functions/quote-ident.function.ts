/**
 * Stackra file contract:
 * Purpose: `quoteIdent`, a SQL identifier, bare when it is a lower-case name and double-quoted otherwise (ADR 0544).
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 7 and 8; proposed, STA-3616).
 */
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { refuseNul } from "#core/functions/refuse-nul.function";

/** A name Postgres folds to itself and that is no reserved word Runway would produce. */
const BARE = /^[a-z_][a-z0-9_]*$/;

/**
 * An identifier, bare when it is a lower-case name and double-quoted otherwise.
 *
 * @throws RunwayInvalidError when it holds a NUL byte or is empty.
 * @example
 * quoteIdent("pay_production_app"); // pay_production_app
 * quoteIdent("Mixed\"Case"); // "Mixed""Case"
 */
export function quoteIdent(name: string): string {
  refuseNul(name, "identifier");
  if (name === "")
    throw new RunwayInvalidError("sql", [{ path: "identifier", message: "is empty" }]);
  return BARE.test(name) ? name : `"${name.replaceAll('"', '""')}"`;
}
