/**
 * Stackra file contract:
 * Purpose: the parity test of the Quality Gate and `pnpm verify:ci` (STA-3938, ADR 0166 amendment 2026-12-09):
 *          `verify:ci` runs tools/scripts/gate-run.mjs, which runs ci.yml's own gate steps, so the two cannot drift
 *          as long as the runner can read every step. This test plans ci.yml against package.json: every gate step is
 *          run locally or skipped for a listed reason, every expression a local run meets is readable, every
 *          `pnpm <script>` a gate step calls exists in the root package.json, and the checks only the gate ran before
 *          (OSV, workflow lint, gen drift, HTTP contracts, Squawk, env names, secrets scan) are in the local run.
 * Boundary: reads this checkout's ci.yml and package.json and inline fixtures; runs no step and no workflow. Part of
 *           `pnpm validate` (`node --test tools/scripts/__tests__`).
 * Runtime: node
 * Governing contract: ADR 0166 (amendment 2026-12-09); ADR 0022 (tests live in tests folders); STA-3938.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { evaluate, holds, interpolate, plan, readCommandFile } from "../gate-run.mjs";

const read = (path) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");
const CI = read("../../../.github/workflows/ci.yml");
const SCRIPTS = JSON.parse(read("../../../package.json")).scripts;

/**
 * The gate steps a local run skips, and why. A new skipped step fails the test until it is listed here with its
 * reason, so nothing the gate checks drops out of `verify:ci` unnoticed.
 */
const SKIPPED = {
  Checkout: "this checkout is the input",
  "Toolchain (mise)": "emulated: each step runs inside `mise exec <install_args>`",
  "Merge-queue guard (version PR alone)": "merge-queue groups only",
  "Turborepo remote cache (sops)": "no vault login on a box; turbo uses its local cache",
  "Public-content private policy (sops)":
    "no vault login; the guard checks without the private policy",
  "Public-content private policy file": "only after the sops step above",
  "Linear key check": "reads a pull request's title, branch, labels and commits",
  "Changeset check":
    "reads the pull request's merge (HEAD~1); `pnpm verify` runs it against origin/main",
};

/** The checks only the gate ran before STA-3938 (standards audit 8.2), by step name: all must run locally. */
const GATE_ONLY_CHECKS = [
  "Dependency scan (OSV-Scanner)",
  "Workflow lint",
  "Committed manifests match gen",
  "HTTP contracts (oasdiff)",
  "Migration lint (Squawk)",
  "Environment names (runway env check)",
  "Secrets scan",
];

test("verify:ci runs the gate runner, which plans every step of ci.yml's gate", () => {
  assert.equal(SCRIPTS["verify:ci"], "node tools/scripts/gate-run.mjs");
  const entries = plan(CI);
  const steps = new Set(entries.map((entry) => entry.name));
  assert.ok(steps.has("Format check") && steps.has("Validate repository"));
});

test("every gate step a local run skips is listed with its reason", () => {
  const skipped = plan(CI).filter((entry) => entry.action === "skip");
  const unlisted = skipped.filter((entry) => !(entry.name in SKIPPED)).map((entry) => entry.name);
  assert.deepEqual(
    unlisted,
    [],
    "list each new skipped gate step in SKIPPED, or make it run locally",
  );
  const stale = Object.keys(SKIPPED).filter(
    (name) => !skipped.some((entry) => entry.name === name),
  );
  assert.deepEqual(stale, [], "a SKIPPED entry names no skipped gate step; drop it");
});

test("the checks only the gate ran before run in verify:ci", () => {
  const run = new Set(
    plan(CI)
      .filter((entry) => entry.action === "run")
      .map((entry) => entry.name),
  );
  assert.deepEqual(
    GATE_ONLY_CHECKS.filter((name) => !run.has(name)),
    [],
  );
});

test("every root script a gate step calls exists in package.json", () => {
  const builtins = new Set(["install", "exec", "run", "dlx", "add", "--filter"]);
  const missing = [];
  for (const entry of plan(CI).filter((e) => e.action === "run"))
    for (const [, name] of String(entry.step.run).matchAll(/\bpnpm\s+(?:run\s+)?([\w:-]+)/g))
      if (!builtins.has(name) && !(name in SCRIPTS)) missing.push(`${entry.name}: pnpm ${name}`);
  assert.deepEqual(missing, []);
});

test("expressions: contexts, comparisons and GitHub's && / || operands", () => {
  assert.equal(evaluate("github.event_name"), "workflow_dispatch");
  assert.equal(evaluate("github.event_name == 'pull_request'"), false);
  assert.equal(evaluate("!github.event.pull_request.head.repo.fork"), true);
  assert.equal(evaluate("vars.X == 'sops' && !github.event.pull_request.head.repo.fork"), false);
  assert.equal(
    evaluate("github.event.pull_request.base.sha || github.event.merge_group.base_sha"),
    "",
  );
  assert.equal(evaluate("steps.range.outputs.base", { range: { base: "abc" } }), "abc");
  assert.equal(evaluate("'it''s'"), "it's");
  assert.throws(() => evaluate("secrets.TOKEN"), /cannot evaluate/);
  assert.throws(() => evaluate("join(github.event.pull_request.labels.*.name, ',')"), /cannot/);
});

test("holds reads bare and wrapped conditions; interpolate fills ${{ }}", () => {
  assert.equal(holds(undefined), true);
  assert.equal(holds("github.event_name == 'merge_group'"), false);
  assert.equal(holds("${{ github.event_name != 'pull_request' }}"), true);
  assert.equal(interpolate("base=${{ steps.r.outputs.b }}!", { r: { b: "x" } }), "base=x!");
});

test("readCommandFile reads NAME=value lines and NAME<<DELIM blocks", () => {
  assert.deepEqual(readCommandFile("A=1\nB<<EOF\nx\ny\nEOF\nC=a=b\n"), {
    A: "1",
    B: "x\ny",
    C: "a=b",
  });
});

test("plan refuses a gate step whose expression a local run cannot read", () => {
  const ci = [
    "jobs:",
    "  dependency-scan:",
    "    steps: []",
    "  gate:",
    "    steps:",
    "      - name: Odd",
    "        env:",
    "          X: ${{ secrets.ODD }}",
    "        run: echo",
  ].join("\n");
  assert.throws(() => plan(ci), /cannot evaluate `secrets\.ODD`/);
});
