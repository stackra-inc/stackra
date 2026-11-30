/**
 * Stackra file contract:
 * Purpose: `approvalsAt(text, stage)`, every approval of a spec at a stage in document order: "Approved by <who>
 *          <YYYY-MM-DD>" on the Status line while the spec sits there, then on each Status history line that moved it
 *          there (a re-approval is a later line).
 * Boundary: pure; reads approvals, never writes one (only the approver does).
 * Runtime: isomorphic
 * Governing contract: ADR 0502 (approval stops); STA-1945 (A-3); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { historyOf } from "#core/functions/history-of.function";
import { statusLine } from "#core/functions/status-line.function";
import { statusWordOf } from "#core/functions/status-word-of.function";
import type { SpecApproval } from "#core/types/spec-approval.type";

/**
 * The approvals recorded for one stage.
 *
 * @param text - spec.md's text.
 * @param stage - a status word (`planned`).
 * @example
 * approvalsAt("## Status history\n- 2026-11-02 → Planned — Approved by owner 2026-11-02\n", "planned");
 * // [{ who: "owner", date: "2026-11-02" }]
 */
export function approvalsAt(text: string, stage: string): SpecApproval[] {
  const lines = statusWordOf(text) === stage ? [statusLine(text)] : [];
  const moved = new RegExp(`→\\s*${stage}\\b`, "i");
  lines.push(
    ...historyOf(text)
      .split("\n")
      .filter((l) => moved.test(l)),
  );
  return lines.flatMap((line) => {
    const found = /Approved by ([^\n]+?) (\d{4}-\d{2}-\d{2})\b/.exec(line);
    return found ? [{ who: found[1] ?? "", date: found[2] ?? "" }] : [];
  });
}
