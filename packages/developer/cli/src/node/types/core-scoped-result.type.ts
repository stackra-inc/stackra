/**
 * Stackra file contract:
 * Purpose: `CoreScopedResult`, what `coreScopedFindings` returns to `stackra validate --repository`: the findings of
 *          the rules that depend on core or app, and one note line per rule it skipped in an app (STA-3462, R4).
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3462.
 */
import type { DirFinding } from "#node/types/dir-finding.type";

/** What the scoped part of the repository gate found, and the note line of each rule it skipped. */
export type CoreScopedResult = {
  /** The findings, in the gate's order: duplicate exports, architecture map, test markers. */
  readonly findings: readonly DirFinding[];

  /** One line per skipped rule, for the gate to print as a note; empty in the core repository. */
  readonly skipped: readonly string[];
};
