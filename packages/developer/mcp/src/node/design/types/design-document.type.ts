/**
 * Stackra file contract:
 * Purpose: `DesignDocument`, what a design tool returns: a JSON document with `ok` and the tool's own fields. `ok:
 *          false` is served as an `isError` tool result, as a failing command's `--json` document is; the same
 *          document is the result's `structuredContent` and, pretty-printed, its text.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: local mode); STA-3660 (the design tools of the stackra-design kit).
 */

/** A design tool's answer. */
export type DesignDocument = {
  /** False when the tool could not answer (an unknown name, a missing source, a board with errors). */
  readonly ok: boolean;
  /** The tool's own fields. */
  readonly [key: string]: unknown;
};
