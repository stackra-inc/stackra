/**
 * Stackra file contract:
 * Purpose: `traceProblems(matrix)`, the Done rules over a trace matrix: every live FR tested (directly or through a
 *          tested P), every P and AC tested, and every SC naming its verification method.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0120; ADR 0502; STA-348; STA-2941 (ported from Figentra Flow 0.11.0).
 */
import type { TraceMatrix } from "#core/types/trace-matrix.type";

/**
 * The Done rules the matrix breaks.
 *
 * @param t - the matrix.
 * @returns one problem per untested id and per SC without a method.
 * @example
 * traceProblems(traceMatrix({ folder, spec, keys })); // ["FR-001 has no test carrying `@covers sta-1:FR-001` …"]
 */
export function traceProblems(t: TraceMatrix): string[] {
  const problems: string[] = [];
  for (const fr of t.frs)
    if (!fr.tested && fr.via.length === 0)
      problems.push(
        `${fr.id} has no test carrying \`@covers ${t.key}:${fr.id}\` (directly or via a P-###)`,
      );
  for (const p of t.ps)
    if (!p.tested) problems.push(`${p.id} has no test carrying \`@covers ${t.key}:${p.id}\``);
  for (const ac of t.acs)
    if (!ac.tested)
      problems.push(`${ac.id} has no test carrying \`@covers ${t.key}:${ac.id}\` (ADR 0502)`);
  for (const sc of t.scs)
    if (!sc.method)
      problems.push(`${sc.id} names no verification method ("— verified by: unit|e2e|k6|manual")`);
  return problems;
}
