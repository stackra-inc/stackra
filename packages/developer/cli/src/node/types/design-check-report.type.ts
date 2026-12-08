/**
 * Stackra file contract:
 * Purpose: `DesignCheckReport`, the part of the board checker's JSON report (the `design_check` tool of the Stackra
 *          design kit) the `design` phase reads: whether it passed, the files it checked and each finding.
 * Boundary: type only, structurally the checker's own `CheckReport` minus the fields the phase ignores (timings, the
 *           icon registry, the type-check command), so the CLI depends on no design-kit package.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3); STA-3633 (design_check with zero findings).
 */
import type { DesignCheckFinding } from "#node/types/design-check-finding.type";

/** The checker's report. */
export type DesignCheckReport = {
  /** True when there is no error and at least one file was checked. */
  readonly ok: boolean;
  /** The files it checked. */
  readonly files: readonly string[];
  /** Every finding the checker reported, errors and warnings alike, in the order it found them. */
  readonly findings: readonly DesignCheckFinding[];
};
