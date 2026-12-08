/**
 * Stackra file contract:
 * Purpose: `ConformanceResult`, one case's result in the `DatabaseProvisioner` conformance suite (ADR 0544 Contract,
 *          Tests).
 * Boundary: type only.
 * Runtime: node
 * Governing contract: ADR 0544 (Contract "Tests"; proposed, STA-3616); ADR 0263 (driver conformance).
 */
/** One case's result. */
export interface ConformanceResult {
  readonly case: string;
  readonly passed: boolean;
  readonly detail?: string;
}
