/**
 * Stackra file contract:
 * Purpose: the split of ADR 0536 (STA-2941) holds: `@stackra/agents` owns the spec gate, the trace and the agent sync,
 *   and Figentra Flow stays only as the pinned runner of the workflow commands. No `.flow/` file, no
 *   `packages/developer/flow-preset`; `@figentra-oss/flow` pinned exactly in the default catalog; `flow.config.json`
 *   minimal (no projection keys, `.agents` as its preset); the scripts run the `stackra` spec and agent commands; every
 *   `fflow <command>` an agent source, a doc page or a guard message names is one the pinned Flow has and Stackra did
 *   not replace; the constitution is `.agents/constitution.md`.
 * Boundary: test only; reads the repository's files (and the installed Flow's command list when it is installed).
 * Runtime: node (node --test, in `pnpm validate`)
 * Governing contract: STA-2941; ADR 0536; ADR 0502.
 * Secrets: none.
 */
// @covers sta-2941:AC-005 sta-2941:AC-007 sta-2941:AC-008
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const ROOT = join(import.meta.dirname, "..", "..", "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");

/** The Flow 0.11.0 commands the workflow still runs (ADR 0536 decision 4). */
const FLOW_WORKFLOW_COMMANDS = new Set([
  "start",
  "spec",
  "task",
  "plan",
  "review",
  "next",
  "gate",
  "land",
  "clean",
  "status",
  "doctor",
  "linear",
  "hooks",
  "resume",
]);
/** `fflow gate` modes Flow keeps; the others (`ci`, `check`, `tasks`, `plan`, `lane`, `branch`) are `stackra spec gate`. */
const FLOW_GATE_MODES = new Set(["run", "dir", "stage", "command"]);
/** Commands Stackra replaced (decisions 1 and 3) or that would render a projection here. */
const REPLACED = new Set([
  "sync",
  "init",
  "update",
  "migrate",
  "preset",
  "readme",
  "check",
  "trace",
  "validate",
]);

/**
 * The problem of one `fflow …` code span, or undefined when it names a workflow command Flow keeps.
 * @param {string} span the text after `fflow `
 */
function flowCommandProblem(span) {
  const [command = "", mode] = span.trim().split(/\s+/);
  if (REPLACED.has(command))
    return `\`fflow ${command}\` is Stackra's now (stackra spec gate|trace, stackra agents sync)`;
  if (!FLOW_WORKFLOW_COMMANDS.has(command))
    return `\`fflow ${command}\` is not a workflow command the pinned Flow keeps`;
  if (
    command === "gate" &&
    mode !== undefined &&
    !mode.startsWith("-") &&
    !FLOW_GATE_MODES.has(mode)
  )
    return `\`fflow gate ${mode}\` is \`stackra spec gate ${mode}\` now`;
  if (command === "gate" && mode === undefined)
    return "`fflow gate` names no mode; say `fflow gate run`";
  return undefined;
}

/**
 * Every `fflow …` code span of a text with its problem.
 * @param {string} text
 */
function flowSpanProblems(text) {
  return [...text.matchAll(/`(?:pnpm exec )?fflow ([^`\n]*)`/g)].flatMap((m) => {
    const problem = flowCommandProblem(m[1] ?? "");
    return problem ? [problem] : [];
  });
}

/** The tracked agent sources and agent docs: skills, rules, agents, hooks, AGENTS.md, the docs' agents pages. */
function agentSources() {
  const out = execFileSync(
    "git",
    [
      "ls-files",
      "--",
      ".agents/skills",
      ".agents/rules",
      ".agents/agents",
      ".agents/hooks",
      ".agents/README.md",
      "AGENTS.md",
      "CLAUDE.md",
      "apps/docs/src/docs/agents",
      "apps/docs/src/docs/runbooks",
    ],
    { cwd: ROOT, encoding: "utf8" },
  );
  return out.split("\n").filter((p) => /\.(md|mdx|mjs)$/.test(p) && !p.endsWith("fflow-guard.mjs"));
}

test("flowCommandProblem keeps the workflow commands and refuses the replaced ones", () => {
  for (const ok of [
    "start <key>",
    "spec paths --json",
    "task wave STA-1",
    "gate run --shards 4",
    "gate dir --slug x",
    "land",
    "next",
  ])
    assert.equal(flowCommandProblem(ok), undefined, ok);
  for (const bad of [
    "sync",
    "gate ci",
    "trace ci",
    "gate tasks tasks.md",
    "init",
    "preset add x",
    "gate",
    "frobnicate",
  ])
    assert.notEqual(flowCommandProblem(bad), undefined, bad);
});

test("Flow stays only as the pinned workflow runner", () => {
  for (const path of [
    ".flow/lock.json",
    ".flow/overrides",
    ".flow/README.md",
    "packages/developer/flow-preset",
  ])
    assert.equal(existsSync(join(ROOT, path)), false, `${path} is back`);
  const tracked = execFileSync("git", ["ls-files", "--", ".flow"], { cwd: ROOT, encoding: "utf8" });
  assert.equal(tracked.trim(), "", ".flow/ holds tracked files again");
  assert.match(
    read("pnpm-workspace.yaml"),
    /^ {2}"@figentra-oss\/flow": 0\.11\.0$/m,
    "Flow is not pinned exactly",
  );
  assert.match(read(".gitignore"), /^\.flow\/current\.json$/m);
  const pkg = JSON.parse(read("package.json"));
  assert.equal(pkg.devDependencies["@figentra-oss/flow"], "catalog:");
  for (const name of [
    "prepare",
    "validate",
    "spec:gate",
    "spec:trace",
    "agents:sync",
    "agents:check",
  ])
    assert.doesNotMatch(pkg.scripts[name], /(^|[^-])fflow /, `${name} still runs fflow`);
  assert.match(pkg.scripts.validate, /stackra\.mjs spec gate ci .*stackra\.mjs spec trace ci/);
  const config = JSON.parse(read("flow.config.json"));
  assert.equal(config.preset, "./.agents", "Flow must read the templates from .agents/");
  for (const key of [
    "projection",
    "agentsMd",
    "mcp",
    "claudeCode",
    "session",
    "baseline",
    "approve",
    "harnesses",
    "profile",
  ])
    assert.equal(
      config[key],
      undefined,
      `flow.config.json has \`${key}\`, a projection or Flow-CI key`,
    );
});

test("agent sources name only the Flow commands the pinned Flow keeps", () => {
  const problems = agentSources().flatMap((path) =>
    flowSpanProblems(read(path)).map((p) => `${path}: ${p}`),
  );
  assert.deepEqual(problems, []);
});

test("the guard's messages name Stackra's sync and only kept Flow commands", () => {
  for (const path of [".agents/hooks/fflow-guard.mjs", ".opencode/plugins/fflow-guard.mjs"]) {
    const text = read(path);
    assert.doesNotMatch(
      text,
      /fflow sync|fflow gate ci|fflow trace/,
      `${path} names a replaced command`,
    );
    for (const named of ["fflow start", "fflow land", "fflow hooks run"].filter((c) =>
      text.includes(c),
    ))
      assert.equal(
        flowCommandProblem(named.slice("fflow ".length)),
        undefined,
        `${path}: ${named}`,
      );
  }
});

test(
  "each kept command exists in the installed Flow",
  { skip: !existsSync(join(ROOT, "node_modules/@figentra-oss/flow/src/commands")) },
  () => {
    const have = new Set(
      readdirSync(join(ROOT, "node_modules/@figentra-oss/flow/src/commands")).map((f) =>
        f.replace(/\.mjs$/, ""),
      ),
    );
    for (const command of FLOW_WORKFLOW_COMMANDS)
      assert.ok(have.has(command), `Flow has no \`${command}\` command`);
  },
);

test("the constitution lives in .agents/", () => {
  assert.equal(existsSync(join(ROOT, ".agents/constitution.md")), true);
});
