/**
 * Stackra file contract:
 * Purpose: `refuseNul`, refuses a NUL byte in text bound for SQL, naming only where it was found.
 * Boundary: pure; the error never quotes the value.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 7 and 8; proposed, STA-3616).
 */
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";

/** Refuses a NUL byte, naming only where it was found. */
export function refuseNul(value: string, what: string): void {
  if (value.includes("\u0000"))
    throw new RunwayInvalidError("sql", [
      { path: what, message: "holds a NUL byte, which SQL text cannot carry" },
    ]);
}
