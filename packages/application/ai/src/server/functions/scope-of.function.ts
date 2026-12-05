/**
 * Stackra file contract:
 * Purpose: `scopeOf(calls, approvals, label)`, the scope line under an answer, from what the run recorded: `changed`
 *          lists the tools that ran after a granted approval (writes), `checked` the other tools that ran, and
 *          `notChecked` the tools that were refused or whose approval was denied; each tool once, in its label.
 * Boundary: pure. Short words from the run's records (action keys through the host's labels), never record bodies or
 *           arguments; each list is cut to the wire's six lines of 140 characters.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 10: `data-scope`); the approved kit plan, sections 7.2 (C3) and 8.1.
 */
import { RunApprovalStatus } from "#contracts/enums/run-approval-status.enum";
import { ToolCallOutcome } from "#contracts/enums/tool-call-outcome.enum";
import type { RunApprovalRecord } from "#contracts/types/run-approval-record.type";
import type { ToolCallRecord } from "#contracts/types/tool-call-record.type";
import { ASSISTANT_WIRE_LIMITS } from "#contracts/wire/assistant-wire-limits.constant";
import type { ScopePart } from "#contracts/wire/scope-part.type";

/** An action key without its `@<version>`. */
const bare = (tool: string): string => tool.replace(/@\d+$/, "");

/**
 * The scope line of one run.
 *
 * @example
 * const scope = scopeOf(await runs.toolCalls(runId), await runs.approvals(runId), (tool) => labels[tool] ?? tool);
 */
export function scopeOf(
  calls: readonly ToolCallRecord[],
  approvals: readonly RunApprovalRecord[],
  label: (tool: string) => string,
): ScopePart {
  const granted = new Set(
    approvals
      .filter((each) => each.status === RunApprovalStatus.Granted)
      .map((each) => bare(each.tool)),
  );
  const denied = approvals
    .filter((each) => each.status === RunApprovalStatus.Denied)
    .map((each) => bare(each.tool));
  const ran = calls
    .filter((call) => call.outcome === ToolCallOutcome.Ok)
    .map((call) => bare(call.tool));
  const refused = calls
    .filter((call) => call.outcome === ToolCallOutcome.Refused)
    .map((call) => bare(call.tool));
  const lines = (tools: readonly string[]): string[] =>
    [...new Set(tools)]
      .map((tool) => label(tool).slice(0, ASSISTANT_WIRE_LIMITS.scopeLineLength))
      .filter((line) => line !== "")
      .slice(0, ASSISTANT_WIRE_LIMITS.scopeLines);
  return {
    checked: lines(ran.filter((tool) => !granted.has(tool))),
    notChecked: lines([...refused, ...denied]),
    changed: lines(ran.filter((tool) => granted.has(tool))),
  };
}
