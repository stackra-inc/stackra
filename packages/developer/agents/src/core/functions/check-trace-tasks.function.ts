/**
 * Stackra file contract:
 * Purpose: `checkTraceTasks(tasks, spec, where)`, a tiered spec's task traceability: each live task covers an
 *          acceptance criterion and names a file; every criterion is covered.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0502; STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { definedIds } from "#core/functions/defined-ids.function";
import { parseTasks } from "#core/functions/parse-tasks.function";

/**
 * The tasks that cover no criterion or name no file.
 *
 * @param tasks - the task lines' document.
 * @param spec - spec.md's text.
 * @param where - how messages name the tasks (`tasks.md`, `spec.md ## Tasks`).
 * @example
 * checkTraceTasks("- [ ] T001 a `x.ts` — covers: AC-001", "- **AC-001**: THE x SHALL y", "tasks.md"); // []
 */
export function checkTraceTasks(tasks: string, spec: string, where: string): string[] {
  const criteria = definedIds(spec, "AC").live;
  const live = parseTasks(tasks).filter((t) => !t.struck);
  if (live.length === 0) return [`${where}: no \`- [ ] T###\` task lines`];
  const problems: string[] = [];
  for (const t of live.filter((x) => x.checkpoint === undefined)) {
    const at = `${where}:${t.line}: ${t.id}`;
    if (!t.covers.some((id) => criteria.has(id)))
      problems.push(`${at} covers no acceptance criterion (AC-###) of spec.md (ADR 0502)`);
    if (t.paths.length === 0) problems.push(`${at} names no file in backticks (ADR 0502)`);
  }
  const covered = new Set(live.flatMap((t) => t.covers));
  for (const ac of criteria)
    if (!covered.has(ac)) problems.push(`${where}: ${ac} is covered by no task`);
  return problems;
}
