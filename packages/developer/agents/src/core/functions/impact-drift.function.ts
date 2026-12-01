/**
 * Stackra file contract:
 * Purpose: `impactDrift(input)`, drift between a spec and a diff: a changed member (`packages/<c>/<n>`, `apps/<n>`,
 *          `services/<n>`) that neither this spec's Impact nor another spec of the diff names; a ticked task whose path
 *          is gone; and, at Done, an Impact "Docs to update" page the diff does not touch.
 * Boundary: pure; `exists` answers whether a repository path exists.
 * Runtime: isomorphic
 * Governing contract: ADR 0120; STA-348; STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { impactOf } from "#core/functions/impact-of.function";
import { memberOf } from "#core/functions/member-of.function";
import { parseTasks } from "#core/functions/parse-tasks.function";
import { statusWordOf } from "#core/functions/status-word-of.function";

/**
 * The drift between a spec and the diff.
 *
 * @param input - the spec and tasks texts, the changed paths, the existence probe and the members other specs name.
 * @returns the drift.
 * @example
 * impactDrift({ spec, changed: ["packages/developer/cli/src/a.ts"], exists: () => true }); // ["the diff changes …"]
 */
export function impactDrift(input: {
  readonly spec: string;
  readonly tasks?: string;
  readonly changed?: readonly string[];
  readonly exists?: (path: string) => boolean;
  readonly named?: ReadonlySet<string>;
}): string[] {
  const { spec, tasks = "", changed = [], exists = (): boolean => true, named = new Set() } = input;
  const problems: string[] = [];
  const impact = impactOf(spec);
  const members = new Set(changed.map(memberOf).filter((m): m is string => Boolean(m)));
  for (const m of members)
    if (!impact.includes(m) && !named.has(m))
      problems.push(`the diff changes \`${m}\`, which no spec in the diff names in its Impact`);
  for (const t of parseTasks(tasks).filter((x) => x.done && !x.struck))
    for (const p of t.paths)
      if (/\//.test(p) && !/[[\]<>*]/.test(p) && !exists(p))
        problems.push(`${t.id} is ticked, but its path \`${p}\` does not exist`);
  if (statusWordOf(spec) === "done") {
    const docs = /^- \*\*Docs to update\*\*:(.*)$/m.exec(impact)?.[1] ?? "";
    for (const d of docs.match(/apps\/docs\/src\/[^\s`,;)]+/g) ?? [])
      if (!changed.includes(d))
        problems.push(`status done, but Impact's doc \`${d}\` is not touched by this diff`);
  }
  return problems;
}
