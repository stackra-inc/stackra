/**
 * Stackra file contract:
 * Purpose: fixture tests of `checkApprovalConcurrency`: a workflow-level non-cancelling group around a `production`
 *          approval fails; the approval job without a cancelling group of its own fails; a job after the approval
 *          without a non-cancelling group of its own fails; the job-level shape passes; a workflow with no approval job
 *          is not checked; the repository's four deploy workflows pass, and each one's deploy job runs in a GitHub
 *          environment runway.yaml declares reviewed (what `stackra deploy` asks of an approved job).
 * Boundary: test only; pure function over fixture text, plus reads of the repository's deploy workflows and runway.yaml.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0468; STA-2953.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { test } from "@stackra/testing";
import { parse } from "yaml";

import { checkApprovalConcurrency } from "#node/functions/check-approval-concurrency.function";

const approve = (concurrency = "") =>
  `  approve:\n    runs-on: ubuntu-latest\n    environment: production\n${concurrency}`;
const deploy = (concurrency = "") =>
  `  deploy:\n    needs: approve\n    uses: ./.github/workflows/runway-cloudflare-workers.yml\n${concurrency}`;
const group = (name: string, cancel: boolean) =>
  `    concurrency:\n      group: ${name}\n      cancel-in-progress: ${cancel}\n`;

const STUCK = `on: push\nconcurrency:\n  group: deploy-docs\n  cancel-in-progress: false\njobs:\n${approve()}\n${deploy()}\n`;
const FIXED = `on: push\njobs:\n${approve(group("deploy-docs-approval", true))}\n${deploy(group("deploy-docs", false))}\n`;

const run = (text: string) => checkApprovalConcurrency([[".github/workflows/x.yml", text]]);

test("checkApprovalConcurrency: a workflow-level group around the approval fails (the stuck deploy-docs)", () => {
  const findings = run(STUCK);
  assert.equal(findings.length, 3);
  assert.match(findings[0] ?? "", /workflow-level concurrency group that does not cancel/);
  assert.match(findings[1] ?? "", /approval job `approve`.*cancel-in-progress: true/);
  assert.match(
    findings[2] ?? "",
    /job `deploy` runs after the approval.*cancel-in-progress: false/,
  );
});

test("checkApprovalConcurrency: the groups on the jobs pass", () => {
  assert.deepEqual(run(FIXED), []);
});

test("checkApprovalConcurrency: an approval that never cancels, or a deploy that may be cut, fails", () => {
  const noCancel = `on: push\njobs:\n${approve(group("a", false))}\n${deploy(group("d", false))}\n`;
  assert.match(run(noCancel)[0] ?? "", /approval job `approve`/);
  const cut = `on: push\njobs:\n${approve(group("a", true))}\n${deploy(group("d", true))}\n`;
  assert.match(run(cut)[0] ?? "", /job `deploy` runs after the approval/);
});

test("checkApprovalConcurrency: environment as { name: production } is an approval; other environments are not checked", () => {
  const named = STUCK.replace("environment: production", "environment:\n      name: production");
  assert.equal(run(named).length, 3);
  const other = STUCK.replace("environment: production", "environment: linear-sync");
  assert.deepEqual(run(other), []);
  assert.deepEqual(run("on: push\njobs: [\n"), []);
});

test("checkApprovalConcurrency: the repository's deploy workflows pass", () => {
  const root = join(import.meta.dirname, "../../../../../../..");
  const files = ["deploy-docs", "deploy-static", "deploy-registry", "deploy-turbo-cache"].map(
    (name): [string, string] => {
      const path = `.github/workflows/${name}.yml`;
      return [path, readFileSync(join(root, path), "utf8")];
    },
  );
  assert.deepEqual(checkApprovalConcurrency(files), []);
});

test("the repository's deploy jobs run in an environment runway.yaml declares reviewed, so stackra deploy accepts them", () => {
  // proveGithubJob refuses a production deploy from a job whose GitHub environment is neither `production` nor one
  // `providers.github.environments` declares with reviewers; deploy-docs ran in an undeclared `docs` (STA-2953).
  const root = join(import.meta.dirname, "../../../../../../..");
  const runway = parse(readFileSync(join(root, "runway.yaml"), "utf8")) as {
    providers: { github: { environments: Record<string, { reviewers?: string[] }> } };
  };
  const reviewed = runway.providers.github.environments;
  for (const name of ["deploy-docs", "deploy-static", "deploy-registry", "deploy-turbo-cache"]) {
    const workflow = parse(readFileSync(join(root, `.github/workflows/${name}.yml`), "utf8")) as {
      jobs: { deploy: { with: { environment: string } } };
    };
    const environment = workflow.jobs.deploy.with.environment;
    assert.ok(
      (reviewed[environment]?.reviewers?.length ?? 0) > 0,
      `${name}: the deploy job's environment ${environment} is not declared reviewed in runway.yaml`,
    );
  }
});
