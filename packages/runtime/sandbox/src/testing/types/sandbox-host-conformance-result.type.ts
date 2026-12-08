/**
 * Stackra file contract:
 * Purpose: `SandboxHostConformanceResult`, the outcome of one case of `runSandboxHostConformance`: its id and what did
 *          not match, empty when the driver met it.
 * Boundary: a type only; a test asserts every result's `mismatches` empty with its own runner.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (Enforcement); ADR 0142.
 */

/** One case's outcome. */
export interface SandboxHostConformanceResult {
  /** The case id (`host.files`, …). */
  readonly id: string;

  /** What did not match; empty when the case passed. */
  readonly mismatches: readonly string[];
}
