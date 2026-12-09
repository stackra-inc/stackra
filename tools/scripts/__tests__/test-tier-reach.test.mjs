/**
 * Stackra file contract:
 * Purpose: hold the repository to the test-tier reach rule (STA-3937, ADR 0182 amendment 2026-12-09): every member's
 *          `test:int` and `test:coverage` script runs in an automatic workflow, and the reader behind the check
 *          (tools/scripts/test-tier-reach.mjs) follows root scripts, turbo filters and called workflows as GitHub and
 *          turbo do. Before STA-3937 both tiers ran only from `pnpm verify:box` and the dispatch-only testbed
 *          fallback, so 36 members' integration tests and 121 members' coverage floors ran in no automatic lane.
 * Boundary: reads this checkout (pnpm-workspace.yaml, package.json files, .github/workflows) and inline fixtures;
 *           writes nothing, runs no workflow. Part of `pnpm validate` (`node --test tools/scripts/__tests__`).
 * Runtime: node
 * Governing contract: ADR 0182 (amendment 2026-12-09); ADR 0022 (tests live in tests folders); STA-3937.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

import {
  automaticRuns,
  filterSelects,
  findUnreached,
  runSelects,
  splitCommands,
  turboRuns,
} from "../test-tier-reach.mjs";

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));

/** The root scripts the fixtures below expand, shaped like the real ones. */
const SCRIPTS = {
  "test:int": "turbo run test:int",
  "test:coverage": "turbo run test:coverage --filter='./packages/**' --filter='./services/**'",
  verify: "pnpm format:check && turbo run lint typecheck test build",
  "verify:box": "pnpm verify && pnpm test:int && pnpm test:coverage",
};

const pkg = (dir, name) => ({ dir, name, scripts: {} });

test("this repository: every test:int and test:coverage script runs in an automatic workflow", () => {
  assert.deepEqual(findUnreached(ROOT), []);
});

test("splitCommands splits lines, continuations and command lists, and drops comments", () => {
  assert.deepEqual(splitCommands("a && b\n# note\nc \\\n  d; e || f"), [
    "a",
    "b",
    "c    d",
    "e",
    "f",
  ]);
});

test("turboRuns follows nested root scripts and passes extra arguments on", () => {
  const runs = turboRuns("pnpm verify:box", SCRIPTS);
  assert.deepEqual(
    runs.map((run) => run.tasks),
    [["lint", "typecheck", "test", "build"], ["test:int"], ["test:coverage"]],
  );
  assert.deepEqual(runs[2].filters, ["./packages/**", "./services/**"]);
  const [withArgs] = turboRuns("pnpm test:int --concurrency=2 --filter=!@x/y", SCRIPTS);
  assert.deepEqual(withArgs, { tasks: ["test:int"], filters: ["!@x/y"], affected: false });
});

test("turboRuns reads bare, exec and expression-guarded --affected runs", () => {
  assert.deepEqual(turboRuns("pnpm exec turbo run test:int --filter @a/b", {}), [
    { tasks: ["test:int"], filters: ["@a/b"], affected: false },
  ]);
  assert.equal(turboRuns("pnpm exec turbo run test ${BASE:+--affected}", {})[0].affected, true);
  assert.deepEqual(turboRuns("echo turbo", {}), []);
  assert.deepEqual(turboRuns("pnpm not-a-root-script", SCRIPTS), []);
});

test("filters select by folder glob or by name, and `!` filters remove members", () => {
  const ui = pkg("packages/design-system/ui", "@stackra/ui");
  const app = pkg("apps/mobile", "@figentra/mobile");
  assert.equal(filterSelects("./packages/**", ui), true);
  assert.equal(filterSelects("./packages/**", app), false);
  assert.equal(filterSelects("@stackra/*", ui), true);
  assert.equal(runSelects([], app), true);
  assert.equal(runSelects(["!@figentra/mobile"], app), false);
  assert.equal(runSelects(["./packages/**", "./services/**"], app), false);
  assert.throws(() => filterSelects("...[HEAD~1]", ui), /cannot evaluate/);
});

test("automaticRuns keeps scheduled workflows and the workflows they call, not dispatch-only ones", () => {
  const workflows = [
    [
      ".github/workflows/ci.yml",
      "on:\n  schedule:\n    - cron: '0 1 * * *'\njobs:\n  call:\n    uses: ./.github/workflows/nightly.yml\n",
    ],
    [
      ".github/workflows/nightly.yml",
      "on:\n  workflow_call:\njobs:\n  int:\n    steps:\n      - run: pnpm test:int\n",
    ],
    [
      ".github/workflows/manual.yml",
      "on:\n  workflow_dispatch:\njobs:\n  cov:\n    steps:\n      - run: pnpm test:coverage\n",
    ],
  ];
  const runs = automaticRuns(workflows, SCRIPTS);
  assert.deepEqual(
    runs.map((run) => [run.workflow, run.tasks]),
    [[".github/workflows/nightly.yml", ["test:int"]]],
  );
});
