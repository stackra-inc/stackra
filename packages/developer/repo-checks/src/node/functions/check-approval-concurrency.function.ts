/**
 * Stackra file contract:
 * Purpose: `checkApprovalConcurrency(workflows)`, the `approval-concurrency` rule (STA-2953). A workflow with a job
 *          in the `production` environment (the owner's one approval, ADR 0468) keeps no workflow-level concurrency
 *          group that does not cancel: a run waiting for the approval holds that group, so every later run queues
 *          behind it and GitHub cancels each pending one when the next arrives, and nothing deploys until someone
 *          approves or cancels the old run. The approval job holds its own group with `cancel-in-progress: true`, so a
 *          newer run supersedes one still waiting; every job that needs it holds its own group with
 *          `cancel-in-progress: false`, so an approved upload is never cut and two never overlap.
 * Boundary: pure over `[path, text]` pairs of `.github/workflows/*.yml`; a file that does not parse is skipped (the
 *           YAML check reports it). Only a job whose `environment` is literally `production` (or `{ name: production }`)
 *           is an approval job.
 * Runtime: node
 * Governing contract: ADR 0468 (the owner's approval); ADR 0514 (deploy-docs); STA-2953.
 */
import { parse } from "yaml";

type Node = { readonly [key: string]: unknown };

/** The GitHub environment that carries the owner's approval (ADR 0468). */
const APPROVAL_ENVIRONMENT = "production";

const isNode = (value: unknown): value is Node => typeof value === "object" && value !== null;

/** The environment name of a job, from `environment: name` or `environment: { name }`. */
const environmentOf = (job: Node): unknown => {
  const environment = job["environment"];
  return isNode(environment) ? environment["name"] : environment;
};

/** The names a job's `needs` lists. */
const needsOf = (job: Node): string[] => {
  const needs = job["needs"];
  if (typeof needs === "string") return [needs];
  return Array.isArray(needs) ? needs.filter((n): n is string => typeof n === "string") : [];
};

/** A concurrency block's `cancel-in-progress`, or undefined when there is no group. */
const cancelOf = (concurrency: unknown): boolean | undefined => {
  if (typeof concurrency === "string") return false;
  if (!isNode(concurrency) || concurrency["group"] === undefined) return undefined;
  return concurrency["cancel-in-progress"] === true;
};

/**
 * The findings of approval workflows whose concurrency can strand later runs or cut an approved deploy.
 *
 * @param workflows - each workflow's repository path and text.
 * @returns one message per finding, naming the workflow, the job and the fix.
 * @example
 * checkApprovalConcurrency([[".github/workflows/deploy-docs.yml", text]]); // [] when the groups are on the jobs
 */
export function checkApprovalConcurrency(
  workflows: readonly (readonly [path: string, text: string])[],
): string[] {
  const out: string[] = [];
  for (const [path, text] of workflows) {
    let doc: unknown;
    try {
      doc = parse(text);
    } catch {
      continue;
    }
    if (!isNode(doc) || !isNode(doc["jobs"])) continue;
    const jobs = Object.entries(doc["jobs"]).filter((e): e is [string, Node] => isNode(e[1]));
    const approvals = jobs
      .filter(([, job]) => environmentOf(job) === APPROVAL_ENVIRONMENT)
      .map(([n]) => n);
    if (approvals.length === 0) continue;
    if (cancelOf(doc["concurrency"]) === false)
      out.push(
        `${path}: a workflow-level concurrency group that does not cancel holds a run while it waits for the ${APPROVAL_ENVIRONMENT} approval, so later runs queue behind it and each is cancelled by the next; put the group on the jobs instead (STA-2953)`,
      );
    for (const name of approvals) {
      const job = jobs.find(([n]) => n === name)?.[1] ?? {};
      if (cancelOf(job["concurrency"]) !== true)
        out.push(
          `${path}: approval job \`${name}\` needs its own concurrency group with \`cancel-in-progress: true\`, so a newer run supersedes one still waiting for approval (STA-2953)`,
        );
    }
    for (const [name, job] of jobs) {
      if (!needsOf(job).some((need) => approvals.includes(need))) continue;
      if (cancelOf(job["concurrency"]) !== false)
        out.push(
          `${path}: job \`${name}\` runs after the approval and needs its own concurrency group with \`cancel-in-progress: false\`, so an approved deploy is never cut and two never overlap (STA-2953)`,
        );
    }
  }
  return out;
}
