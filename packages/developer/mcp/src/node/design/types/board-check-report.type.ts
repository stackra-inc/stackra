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
  readonly ok: boolean;
  readonly errors: number;
  readonly warnings: number;
  readonly files: readonly string[];
  readonly typeCheck: {
    readonly command: string;
    readonly errors: number;
    readonly elsewhere: number;
  };
  readonly icons: { readonly source: string; readonly registered: number };
  readonly findings: readonly BoardFinding[];
  readonly durationMs: number;
};
