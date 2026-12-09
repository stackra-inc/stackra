/**
 * Stackra file contract:
 * Purpose: `dataPlanLines(plan)`, the printout of one Figentra Data plan (ADR 0544 decision 8): a line per change in
 *          apply order (`<kind> <target>: <detail>`, with the runbook of a `replace-refused` change), a `refused:` line
 *          per problem, or one line saying live matches the declaration. `runway data plan` and the data step of
 *          `stackra deploy` print the same lines.
 * Boundary: pure; a plan holds names and settings only, so a line never carries a value.
 * Runtime: node
 * Governing contract: ADR 0544 (decision 8); STA-3842.
 */
import type { DataPlan } from "#core/types/data-plan.type";

/**
 * The lines of `plan`.
 *
 * @example
 * dataPlanLines(plan); // ["create           database pay_staging: owner pay_staging_owner", …]
 */
export function dataPlanLines(plan: DataPlan): string[] {
  const lines = plan.lines.map(
    (line) =>
      `${line.kind.padEnd(16)} ${line.target}: ${line.detail}${line.runbook === undefined ? "" : ` (runbook: ${line.runbook})`}`,
  );
  for (const problem of plan.problems) lines.push(`refused: ${problem}`);
  if (lines.length === 0) lines.push("no changes: live matches the declaration");
  return lines;
}
