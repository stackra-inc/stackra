/**
 * Stackra file contract:
 * Purpose: fixture tests of `checkBotLockfileCommit`: a `workflow_run` workflow that pushes and allow-lists
 *          pnpm-lock.yaml fails (the SEC-09 regression); refusing a lockfile on an `::error` line or naming it in a
 *          comment passes; a pull_request workflow, or one that never commits, is not checked; the repository's own
 *          Regen (push) workflow passes.
 * Boundary: test only; pure function over fixture text, plus a read of the repository's regen-push.yml.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0019; STA-3975 (SEC-09).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { test } from "@stackra/testing";

import { checkBotLockfileCommit } from "#node/functions/check-bot-lockfile-commit.function";

/** A workflow with the given trigger whose one job runs `check` and then `push`. */
const workflow = (on: string, check: string, push = "git commit -m x\n          git push") =>
  `on:\n  ${on}:\n    workflows: [Regen]\njobs:\n  push:\n    runs-on: ubuntu-latest\n    steps:\n      - run: |\n          ${check}\n      - run: |\n          ${push}\n`;

const ALLOWS = String.raw`generated='^(pnpm-lock\.yaml|(.+/)?openapi\.json)$'`;

const run = (text: string) => checkBotLockfileCommit([[".github/workflows/x.yml", text]]);

test("checkBotLockfileCommit: a workflow_run job that allow-lists the lockfile and pushes fails", () => {
  const findings = run(workflow("workflow_run", ALLOWS));
  assert.equal(findings.length, 1);
  assert.match(findings[0] ?? "", /job `push` names a lockfile.*SEC-09/);
});

test("checkBotLockfileCommit: pull_request_target is privileged too, and every lockfile name counts", () => {
  for (const name of ["package-lock.json", "yarn.lock", "bun.lockb", "npm-shrinkwrap.json"])
    assert.equal(run(workflow("pull_request_target", `git add ${name}`)).length, 1, name);
});

test("checkBotLockfileCommit: a comment line or an ::error refusal may name the lockfile", () => {
  const refusal = `# never pnpm-lock.yaml\n          echo "::error title=Regen::pnpm-lock.yaml is never committed"`;
  assert.deepEqual(run(workflow("workflow_run", refusal)), []);
});

test("checkBotLockfileCommit: a pull_request workflow, or a privileged one that never commits, is not checked", () => {
  assert.deepEqual(run(workflow("pull_request", ALLOWS)), []);
  assert.deepEqual(run(workflow("workflow_run", ALLOWS, "echo done")), []);
  assert.deepEqual(run("on: [push\n"), []);
});

test("checkBotLockfileCommit: the repository's Regen (push) passes", () => {
  const path = ".github/workflows/regen-push.yml";
  const text = readFileSync(join(import.meta.dirname, "../../../../../../..", path), "utf8");
  assert.deepEqual(checkBotLockfileCommit([[path, text]]), []);
  // And the old allow-list, with the lockfile in it, would have failed.
  const old = text.replace("generated='^(", String.raw`generated='^(pnpm-lock\.yaml|`);
  assert.notEqual(old, text);
  assert.equal(checkBotLockfileCommit([[path, old]]).length, 1);
});
