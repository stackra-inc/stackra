/**
 * Stackra file contract:
 * Purpose: `BoardCheckReport`, what `checkBoards` returns: `ok` (no error and at least one file checked), the counts,
 *          the checked files, how the type check ran, where the icon names came from, the findings and the time taken.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3660.
 */
import type { BoardFinding } from "#node/design/types/board-finding.type";

/** The board check's report. */
export type BoardCheckReport = {
  /** True when no finding is an error and at least one file was checked. */
  readonly ok: boolean;
  /** How many findings have the error severity. */
  readonly errors: number;
  /** How many findings have the warning severity. */
  readonly warnings: number;
  /** The board files that were checked, relative to the root. */
  readonly files: readonly string[];
  /** How the type check ran: its command, its errors in the boards and its errors elsewhere. */
  readonly typeCheck: {
    readonly command: string;
    readonly errors: number;
    readonly elsewhere: number;
  };
  /** Where the registered icon names came from and how many there are. */
  readonly icons: { readonly source: string; readonly registered: number };
  /** Every finding, errors and warnings, in file and line order. */
  readonly findings: readonly BoardFinding[];
  /** How long the whole check took, in milliseconds. */
  readonly durationMs: number;
};
