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
  /** The name of the conformance case that ran. */
  readonly case: string;
  /** True when the driver met the case. */
  readonly passed: boolean;
  /** Why the case failed, when it did. */
  readonly detail?: string;
}
