/**
 * Stackra file contract:
 * Purpose: `checkTasks(tasks, context)`, the tasks lint: unique ids; each live task covers ids spec.md or plan.md
 *          define, names a known route (Stackra rules) and real dependencies; checkpoints (FR-25) end their phase and
 *          cover nothing; no dependency cycle; every live FR covered; no two `[P]` tasks of one phase share a path.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0120; STA-1945 (FR-25); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { definedIds } from "#core/functions/defined-ids.function";
import { parseTasks } from "#core/functions/parse-tasks.function";
import { planProperties } from "#core/functions/plan-properties.function";
import type { SpecRules } from "#core/types/spec-rules.type";
import type { ParsedTask } from "#core/types/parsed-task.type";

/** The dependency cycles among the live tasks, each once. */
const cycles = (live: readonly ParsedTask[]): string[] => {
  const problems: string[] = [];
  const deps = new Map(live.map((t) => [t.id, t.deps]));
  const state = new Map<string, "open" | "done">();
  const visit = (id: string, trail: readonly string[]): void => {
    if (state.get(id) === "done") return;
    if (state.get(id) === "open") {
      problems.push(`tasks.md: dependency cycle ${[...trail, id].join(" → ")}`);
      return;
    }
    state.set(id, "open");
    for (const d of deps.get(id) ?? []) visit(d, [...trail, id]);
    state.set(id, "done");
  };
  for (const id of deps.keys()) visit(id, []);
  return problems;
};

/** A checkpoint's own rules (FR-25). */
const checkpointProblems = (
  t: ParsedTask,
  next: ParsedTask | undefined,
  seen: ReadonlyMap<string, number>,
): string[] => {
  const at = `tasks.md:${t.line}: ${t.id}`;
  const problems: string[] = [];
  if (!t.checkpoint) problems.push(`${at} is a checkpoint with no command`);
  if (t.optional) problems.push(`${at} is a checkpoint, which cannot be optional`);
  if (t.covers.length || t.route || t.role)
    problems.push(`${at} is a checkpoint, which covers nothing and names no route or role`);
  if (next?.phase === t.phase)
    problems.push(`${at} is a checkpoint, but ${next.id} follows it in its phase`);
  for (const d of t.deps)
    if (!seen.has(d)) problems.push(`${at} depends on ${d}, which does not exist`);
  return problems;
};

/**
 * The tasks lint's problems, in document order.
 *
 * @param tasksText - tasks.md's text.
 * @param context - spec.md and plan.md, the task types and the rule set.
 * @example
 * checkTasks(tasks, { spec, plan, known: new Set(["package"]), rules: SPEC_RULE_SETS.stackra }); // []
 */
export function checkTasks(
  tasksText: string,
  context: {
    readonly spec?: string;
    readonly plan?: string;
    readonly known?: ReadonlySet<string>;
    readonly rules: SpecRules;
  },
): string[] {
  const { spec = "", plan = "", known = new Set<string>(), rules } = context;
  const tasks = parseTasks(tasksText);
  if (tasks.length === 0) return ["tasks.md: no `- [ ] T###` task lines"];
  const problems: string[] = [];
  const ids = new Set(definedIds(spec, "(?:FR|SC|EC|AC)").live);
  for (const p of planProperties(plan).keys()) ids.add(p);
  const seen = new Map<string, number>();
  for (const t of tasks) {
    const before = seen.get(t.id);
    if (before !== undefined) problems.push(`tasks.md:${t.line}: ${t.id} repeats line ${before}`);
    seen.set(t.id, t.line);
  }
  const live = tasks.filter((t) => !t.struck);
  for (const [i, t] of live.entries()) {
    if (t.checkpoint !== undefined) {
      problems.push(...checkpointProblems(t, live[i + 1], seen));
      continue;
    }
    const at = `tasks.md:${t.line}: ${t.id}`;
    if (t.covers.length === 0) problems.push(`${at} has no \`covers:\``);
    for (const id of t.covers)
      if (!ids.has(id))
        problems.push(`${at} covers ${id}, which spec.md and plan.md do not define`);
    if (rules.routes) {
      if (!t.route) problems.push(`${at} has no \`route:\``);
      else if (known.size > 0 && !known.has(t.route))
        problems.push(`${at} route \`${t.route}\` is not a task type in .agents/routing.yaml`);
    }
    for (const d of t.deps)
      if (!seen.has(d)) problems.push(`${at} depends on ${d}, which does not exist`);
  }
  problems.push(...cycles(live));
  const covered = new Set(live.flatMap((t) => t.covers));
  for (const fr of definedIds(spec, "FR").live)
    if (!covered.has(fr)) problems.push(`tasks.md: ${fr} is covered by no task`);
  const waves = new Map<string, string>();
  for (const t of live.filter((x) => x.parallel))
    for (const path of t.paths) {
      const k = `${t.phase}\0${path}`;
      const first = waves.get(k);
      if (first === undefined) waves.set(k, t.id);
      else problems.push(`tasks.md: [P] tasks ${first} and ${t.id} share \`${path}\` in one wave`);
    }
  return problems;
}
