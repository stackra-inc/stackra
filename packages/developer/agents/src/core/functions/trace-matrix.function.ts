/**
 * Stackra file contract:
 * Purpose: `traceMatrix(input)`, one spec folder's traceability: each live FR, P and AC with the tasks that cover it
 *          and whether a test carries `@covers <key>:<id>` (an FR also through a tested P that validates it), each SC
 *          with its `verified by:` method, and each live task's tick.
 * Boundary: pure; `tests` is the text of the repository's test files. A task counts as done by its `[x]` marker
 *           (Figentra Flow's evidence record is not part of Stackra).
 * Runtime: isomorphic
 * Governing contract: ADR 0120; ADR 0502; STA-348; STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { coversTags } from "#core/functions/covers-tags.function";
import { definedIds } from "#core/functions/defined-ids.function";
import { definedLines } from "#core/functions/defined-lines.function";
import { parseTasks } from "#core/functions/parse-tasks.function";
import { planProperties } from "#core/functions/plan-properties.function";
import type { KeyScheme } from "#core/types/key-scheme.type";
import type { TraceMatrix } from "#core/types/trace-matrix.type";

/**
 * The trace matrix of one spec folder.
 *
 * @param input - the folder name, its spec, plan and tasks texts, the tests' text and the key scheme.
 * @returns the matrix.
 * @example
 * traceMatrix({ folder: "sta-1-x", spec, plan, tasks, tests: "// @covers sta-1:FR-001", keys }).frs[0]?.tested; // true
 */
export function traceMatrix(input: {
  readonly folder: string;
  readonly spec: string;
  readonly plan?: string;
  readonly tasks?: string;
  readonly tests?: string;
  readonly keys: KeyScheme;
}): TraceMatrix {
  const { folder, spec, plan = "", tasks = "", tests = "", keys } = input;
  const key = keys.folderKey(folder);
  const covered = new Set(coversTags(tests, key));
  const live = parseTasks(tasks).filter((t) => !t.struck);
  const tasksFor = (id: string): string[] =>
    live.filter((t) => t.covers.includes(id)).map((t) => t.id);
  const props = planProperties(plan);
  const ps = [...props.keys()].map((id) => ({ id, tasks: tasksFor(id), tested: covered.has(id) }));
  const frs = [...definedIds(spec, "FR").live].map((id) => ({
    id,
    tasks: tasksFor(id),
    tested: covered.has(id),
    via: ps.filter((p) => p.tested && (props.get(p.id) ?? []).includes(id)).map((p) => p.id),
  }));
  const scLines = definedLines(spec, "SC");
  const scs = [...definedIds(spec, "SC").live].map((id) => ({
    id,
    method: /verified by:\s*([a-z0-9/ -]+)/i.exec(scLines.get(id) ?? "")?.[1]?.trim(),
  }));
  const acs = [...definedIds(spec, "AC").live].map((id) => ({
    id,
    tasks: tasksFor(id),
    tested: covered.has(id),
  }));
  return { key, frs, ps, scs, acs, tasks: live.map((t) => ({ id: t.id, done: t.done })) };
}
