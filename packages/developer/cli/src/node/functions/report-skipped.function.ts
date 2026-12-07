/**
 * Stackra file contract:
 * Purpose: `reportSkipped(io, reason)`, how a repository check command reports that it does not apply to this
 *          workspace (a core-only check in an app, a tool the app has not installed): one info line with the reason,
 *          an empty findings array as the `--json` data (the same shape `reportFindings` writes), and exit code 0, so
 *          a skipped check never fails a gate.
 * Boundary: output only; the caller decides that the check does not apply.
 * Runtime: node
 * Governing contract: ADR 0506 (`--json` data); STA-3462 (R4: core-only checks skip in an app with a clear note).
 */
import type { CommandIo } from "@stackra/console";

/**
 * Reports a skipped check and returns its exit code, always 0.
 *
 * @param io - the command's io.
 * @param reason - one line: what was skipped and why (and how to turn it on, when the workspace can).
 * @example
 * return reportSkipped(io, "skipped: the architecture map is the Stackra core repository's docs map");
 */
export function reportSkipped(io: CommandIo, reason: string): number {
  // The data stays a findings array, so a script that reads `--json` sees "nothing found", not a new shape.
  if (io.json) io.output.json([]);
  io.output.info(reason);
  return 0;
}
