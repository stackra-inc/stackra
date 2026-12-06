/**
 * Stackra file contract:
 * Purpose: `cronTriggerPlanOf`, the `WorkerCronPlan` the generated Workers entry embeds for @stackra/scheduler/worker
 *          `dispatchScheduled`, from `workerCronsOf`'s rows: per expression, `tick` (with `crons: false` for a
 *          `schedules` token), the `fire:<key>` keys in order and the named tasks in order.
 * Boundary: pure; the plan is plain data, so the entry can write it as a JSON literal. A token that is not `tick`,
 *           `schedules`, `fire:<key>` or a `WORKER_CRON_TASKS` name, or an expression listed twice, is a gen bug and
 *           throws, so a plan the dispatch would misread is never written.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 4).
 */
import { WORKER_CRON_TASKS } from "#core/constants/worker-cron-tasks.constant";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";
import type { WorkerCronPlan } from "#core/types/worker-cron-plan.type";

/** The prefix of a token that fires a cron action's slot. */
const FIRE = "fire:";

/** Every task name a plan may carry. */
const TASKS: ReadonlySet<string> = new Set(WORKER_CRON_TASKS.map((task) => task.name));

/**
 * The plan of `rows`.
 *
 * @throws TypeError for an unknown token, an empty `fire:` key, or an expression listed twice.
 * @example
 * cronTriggerPlanOf([{ cron: "* * * * *", runs: "schedules relay" }, { cron: "0 9 * * *", runs: "fire:a@1" }]);
 * // { "* * * * *": { tick: true, crons: false, fire: [], tasks: ["relay"] }, "0 9 * * *": { tick: false, fire: ["a@1"] } }
 */
export function cronTriggerPlanOf(rows: WorkerBuildFacts["crons"]): WorkerCronPlan {
  const plan = new Map<string, WorkerCronPlan[string]>();
  for (const row of rows) {
    if (plan.has(row.cron)) throw new TypeError(`the Cron Trigger ${row.cron} is listed twice`);
    let tick = false;
    let crons = false;
    const fire: string[] = [];
    const tasks: string[] = [];
    for (const token of row.runs.split(" ").filter((part) => part.length > 0))
      if (token === "tick") {
        tick = true;
        crons = true;
      } else if (token === "schedules") tick = true;
      else if (token.startsWith(FIRE) && token.length > FIRE.length)
        fire.push(token.slice(FIRE.length));
      else if (TASKS.has(token)) tasks.push(token);
      else throw new TypeError(`the Cron Trigger ${row.cron} runs an unknown step: ${token}`);
    plan.set(row.cron, {
      tick,
      ...(tick && !crons ? { crons: false } : {}),
      fire,
      ...(tasks.length > 0 ? { tasks } : {}),
    });
  }
  return Object.fromEntries(plan);
}
