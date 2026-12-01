/**
 * Stackra file contract:
 * Purpose: `checkStage(folder, text, context)`, the stage gate of one spec folder at its declared `**Status**`: the
 *          folder key, the status, the spec rules (`checkSpec`), the approvals, the EARS criteria, the document gates
 *          (sources, vague words, placeholders, components) for specs clarified on or after `DOCUMENT_GATES_SINCE`, the
 *          task trees, the status history line, a small spec's `## Design` and `## Tasks`, plan.md and tasks.md at
 *          Planned and Tasked, and the ticks at Implementing and Done. A Draft spec gets the spec checks as warnings
 *          (`at approval: …`) only.
 * Boundary: pure; every input is in `context`. Figentra Flow's team roster rules (`team:`) are not part of Stackra's
 *           gate: Stackra configures no roster.
 * Runtime: isomorphic
 * Governing contract: ADR 0502; ADR 0120 (decision 1); STA-1945 (FR-25 to FR-30); STA-2127; STA-2941 (ported from
 *                     Figentra Flow 0.11.0).
 */
import { DOCUMENT_GATES_SINCE } from "#core/constants/document-gates-since.constant";
import { SPEC_STATUS_WORDS } from "#core/constants/spec-status-words.constant";
import { atLeast } from "#core/functions/at-least.function";
import { checkApprovals } from "#core/functions/check-approvals.function";
import { checkComponents } from "#core/functions/check-components.function";
import { checkCriteria } from "#core/functions/check-criteria.function";
import { checkDesign } from "#core/functions/check-design.function";
import { checkPlaceholders } from "#core/functions/check-placeholders.function";
import { checkPlan } from "#core/functions/check-plan.function";
import { checkSmallDesign } from "#core/functions/check-small-design.function";
import { checkSources } from "#core/functions/check-sources.function";
import { checkSpec } from "#core/functions/check-spec.function";
import { checkTaskTrees } from "#core/functions/check-task-trees.function";
import { checkTasks } from "#core/functions/check-tasks.function";
import { checkTraceTasks } from "#core/functions/check-trace-tasks.function";
import { checkVague } from "#core/functions/check-vague.function";
import { clarifiedBefore } from "#core/functions/clarified-before.function";
import { historyOf } from "#core/functions/history-of.function";
import { issueLine } from "#core/functions/issue-line.function";
import { parseTasks } from "#core/functions/parse-tasks.function";
import { sectionOf } from "#core/functions/section-of.function";
import { statusWordOf } from "#core/functions/status-word-of.function";
import { stripComments } from "#core/functions/strip-comments.function";
import { tierOf } from "#core/functions/tier-of.function";
import type { StageContext } from "#core/types/stage-context.type";

/** A small spec's rules: its `## Design` from Planned and its `## Tasks` from Tasked. */
const smallProblems = (text: string, status: string, documented: boolean): string[] => {
  const problems: string[] = [];
  const design = sectionOf(text, "Design");
  const steps = sectionOf(text, "Tasks");
  if (atLeast(status, "planned")) {
    if (design === undefined)
      problems.push(`status ${status} needs a \`## Design\` section in a small spec`);
    else
      problems.push(
        ...checkDesign(design, "spec.md ## Design", "###"),
        ...(documented ? checkSmallDesign(design) : []),
      );
  }
  if (atLeast(status, "tasked")) {
    if (steps === undefined)
      problems.push(`status ${status} needs a \`## Tasks\` section in a small spec`);
    else problems.push(...checkTraceTasks(steps, text, "spec.md ## Tasks"));
  }
  return problems;
};

/**
 * The problems that fail the gate; warnings go to `context.warn`.
 *
 * @param folder - the spec folder's name (`sta-12-billing`).
 * @param text - spec.md's text.
 * @param context - the folder's files, plan and tasks, and the repository's rules.
 * @returns the problems; empty when the spec holds at its status.
 * @example
 * checkStage("sta-12-billing", spec, { keys, rules: SPEC_RULE_SETS.stackra, files: ["spec.md"] }); // []
 */
export function checkStage(folder: string, text: string, context: StageContext): string[] {
  const {
    files = [],
    tasks = "",
    plan = "",
    known,
    keys,
    rules,
    marks = new Set<string>(),
    words = [],
    warn = (): void => {},
  } = context;
  const body = stripComments(text);
  const key = keys.folderKey(folder);
  if (!key) return [`folder \`${folder}\` is not \`<key>-<slug>\` (ADR 0120 D1)`];
  const status = statusWordOf(text);
  if (!SPEC_STATUS_WORDS.includes(status))
    return [`\`**Status**\` is not one of ${SPEC_STATUS_WORDS.join(", ")}`];
  if (status === "abandoned" || status === "superseded") return [];
  const problems: string[] = [];
  const linear = issueLine(body, keys);
  if (linear && linear !== key)
    problems.push(
      `the spec's key ${keys.display(linear)} does not match the folder key ${keys.display(key)}`,
    );
  // STA-2127: a Draft spec gets the same spec checks as warnings, so its author sees them before approval.
  const draft = status === "draft";
  const found = draft ? [] : problems;
  found.push(...checkSpec(text, keys, rules), ...checkApprovals(text));
  const tier = tierOf(text);
  const history = historyOf(text);
  const documented = !clarifiedBefore(history, DOCUMENT_GATES_SINCE);
  if (tier !== undefined && tier !== "trivial") found.push(...checkCriteria(text));
  if (documented && tier !== undefined && tier !== "trivial") {
    found.push(...checkSources(text));
    const vague = checkVague(text, words, tier);
    found.push(...vague.problems);
    for (const w of vague.warnings) warn(w);
  }
  if (draft) {
    // FR-28: a big spec's approval stop is Clarified, so its placeholders are part of the Draft warnings.
    if (documented && tier === "big")
      found.push(...checkPlaceholders(text, marks).map((p) => `spec.md: ${p}`));
    for (const p of found) warn(`at approval: ${p}`);
    return problems;
  }
  // FR-28: what an approval stop approves holds no placeholder, empty mandatory section or open question.
  if (documented && (tier === "feature" || tier === "big")) {
    if (atLeast(status, tier === "big" ? "clarified" : "planned"))
      problems.push(...checkPlaceholders(text, marks).map((p) => `spec.md: ${p}`));
    if (atLeast(status, "planned") && files.includes("plan.md"))
      problems.push(
        ...checkPlaceholders(plan, marks).map((p) => `plan.md: ${p}`),
        ...checkComponents(plan),
      );
  }
  if (atLeast(status, "tasked")) {
    const trees = checkTaskTrees(text, plan, tasks, folder);
    problems.push(...trees.problems);
    for (const w of trees.warnings) warn(w);
  }
  if (!new RegExp(String.raw`→\s*${status}\b`, "i").test(history))
    problems.push(
      `\`## Status history\` has no "→ ${status.charAt(0).toUpperCase()}${status.slice(1)}" line`,
    );
  // ADR 0502: a small spec's design and tasks are sections of spec.md, not files.
  if (tier === "small") return [...problems, ...smallProblems(text, status, documented)];
  const tiered = tier === "feature" || tier === "big";
  if (tiered && atLeast(status, "planned") && files.includes("plan.md"))
    problems.push(...checkDesign(plan, "plan.md", "##"));
  if (tiered && atLeast(status, "tasked") && files.includes("tasks.md"))
    problems.push(...checkTraceTasks(tasks, text, "tasks.md"));
  if (atLeast(status, "planned")) {
    if (files.includes("plan.md")) problems.push(...checkPlan(plan, text, rules));
    else problems.push(`status ${status} needs plan.md`);
  }
  if (atLeast(status, "tasked")) {
    if (files.includes("tasks.md"))
      problems.push(...checkTasks(tasks, { spec: text, plan, ...(known ? { known } : {}), rules }));
    else problems.push(`status ${status} needs tasks.md`);
  }
  const live = parseTasks(tasks).filter((t) => !t.struck);
  if (atLeast(status, "implementing") && !live.some((t) => t.done))
    problems.push(`status ${status}, but no task is ticked`);
  // FR-25: an optional task may stay open at Done (status reports it)
  const open = live.filter((t) => !t.done && !t.optional).map((t) => t.id);
  if (status === "done" && open.length > 0)
    problems.push(`status done, but ${open.join(", ")} are unticked`);
  return problems;
}
