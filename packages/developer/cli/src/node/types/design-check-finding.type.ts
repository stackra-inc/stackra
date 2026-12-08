/**
 * Stackra file contract:
 * Purpose: `DesignCheckFinding`, one finding of the board checker of the Stackra design kit (the `design_check` tool)
 *          as the `design` phase of `stackra check` reads it: its file, line, rule, severity and message.
 * Boundary: type only, structurally the checker's own `Finding`, so the CLI depends on no design-kit package.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3); STA-3633 (design_check with zero findings).
 */

/** One finding of the board checker. */
export type DesignCheckFinding = {
  /** The file, relative to the root the checker ran in. */
  readonly file: string;
  /** Its line, or 0 for a finding about the whole file or the environment. */
  readonly line: number;
  /** The rule id (`unknown-icon`, `raw-color`, `environment`, …). */
  readonly rule: string;
  /** `error` or `warning`; the gate counts both. */
  readonly severity: "error" | "warning";
  /** What is wrong and how to fix it. */
  readonly message: string;
};
