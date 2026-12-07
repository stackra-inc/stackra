/**
 * Stackra file contract:
 * Purpose: hold `headless-setup-smoke.mjs` to its contract (STA-3624): against fakes that behave every step passes in
 *          order; a run with a terminal fails at once; a command that waits for input (still running at the time
 *          bound) fails its step as "waited for input"; output that shows a question fails it even with exit 0; an
 *          exit code other than the expected one fails it; `create` with no folder must exit 2; `agents setup` must
 *          leave each tool's files; `CI` never reaches a child; and a usage or setup error is exit 2.
 * Boundary: `runHeadlessSmoke` with injected fakes (no process, container or network); the helpers on fixed text; the
 *           exit codes run the script with arguments that stop it before any step.
 * Runtime: node
 * Governing contract: ADR 0022 (tests live in tests folders); STA-3624.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  AGENT_PATHS,
  AGENT_TARGETS,
  childEnv,
  judgeRun,
  PLACEHOLDER_REGISTRY,
  promptSign,
  readOptions,
  renderSummary,
  runHeadlessSmoke,
  STEPS,
} from "../headless-setup-smoke.mjs";

const SCRIPT = fileURLToPath(new URL("../headless-setup-smoke.mjs", import.meta.url));

const OPTIONS = {
  core: "/core",
  template: "/template",
  out: "/out",
  tarballs: "/tarballs",
  stepTimeoutMs: 1000,
};

/**
 * A world where every command behaves; `override(line)` may return another result for one command line, and `files`
 * are the paths that exist.
 */
function fakeWorld({ override = () => undefined, tty = { stdin: false, stdout: false } } = {}) {
  const calls = [];
  const files = new Set([
    "/out/yes-app/.npmrc",
    ...AGENT_PATHS.map((path) => `/out/flags-app/${path}`),
  ]);
  return {
    calls,
    files,
    deps: {
      tty: () => tty,
      run: async (command, args, { cwd }) => {
        const line = [command, ...args].join(" ");
        calls.push({ line, cwd });
        const changed = override(line);
        if (changed !== undefined) return { output: "", timedOut: false, code: 0, ...changed };
        if (line.endsWith(" create"))
          return { code: 2, output: "The argument <directory> is missing\n", timedOut: false };
        if (line.endsWith("agents setup"))
          return { code: 2, output: "agents setup needs at least one --target\n", timedOut: false };
        return { code: 0, output: "ok\n", timedOut: false };
      },
      exists: (path) => files.has(path),
      read: () => `@stackra:registry=${PLACEHOLDER_REGISTRY}\n`,
      packages: () => [
        { name: "@stackra/cli", version: "0.35.0", dir: "/core/packages/developer/cli" },
      ],
      log: () => {},
    },
  };
}

test("every step passes in order against a world that behaves", async () => {
  const world = fakeWorld();
  const summary = await runHeadlessSmoke(OPTIONS, world.deps);
  assert.equal(summary.status, "passed");
  assert.deepEqual(
    summary.steps.map((row) => [row.name, row.status]),
    STEPS.map((name) => [name, name === "pack" ? "skipped" : "passed"]),
  );
  const lines = world.calls.map((call) => call.line);
  // `create` with every question as a flag, and no --yes.
  const flags = lines.find((line) => line.includes("create flags-app"));
  assert.ok(flags !== undefined);
  for (const flag of [
    "--name",
    "--scope",
    "--edition",
    "--pm",
    "--licence",
    "--region",
    "--target",
  ])
    assert.ok(flags.includes(flag), flag);
  assert.ok(!flags.includes("--yes"));
  assert.ok(!flags.includes("--no-doctor"));
  // `agents setup` for every tool.
  const setup = lines.find((line) => line.startsWith("pnpm exec stackra agents setup --target"));
  for (const target of AGENT_TARGETS) assert.ok(setup.includes(`--target ${target}`), target);
});

test("a run with a terminal fails at once", async () => {
  const world = fakeWorld({ tty: { stdin: true, stdout: false } });
  const summary = await runHeadlessSmoke(OPTIONS, world.deps);
  assert.equal(summary.failed, "terminal");
  assert.equal(world.calls.length, 0);
});

test("a command still running at the time bound fails as waiting for input", async () => {
  const world = fakeWorld({
    override: (line) =>
      line.includes("create flags-app") ? { timedOut: true, code: 1 } : undefined,
  });
  const summary = await runHeadlessSmoke(OPTIONS, world.deps);
  assert.equal(summary.failed, "create-flags");
  assert.match(summary.reason, /waited for input or hung/);
});

test("output that shows a question fails the step even with exit 0", async () => {
  const world = fakeWorld({
    override: (line) =>
      line.includes("create yes-app")
        ? { output: 'Cannot ask "Which edition?" without a terminal\n' }
        : undefined,
  });
  const summary = await runHeadlessSmoke(OPTIONS, world.deps);
  assert.equal(summary.failed, "create-yes");
  assert.match(summary.reason, /asked a question/);
});

test("create with no folder must exit 2", async () => {
  const world = fakeWorld({
    override: (line) => (line.endsWith(" create") ? { code: 0 } : undefined),
  });
  const summary = await runHeadlessSmoke(OPTIONS, world.deps);
  assert.equal(summary.failed, "create-usage");
  assert.match(summary.reason, /expected 2/);
});

test("agents setup must leave each tool's files", async () => {
  const world = fakeWorld();
  world.files.delete("/out/flags-app/.opencode/plugins/guard/index.mjs");
  const summary = await runHeadlessSmoke(OPTIONS, world.deps);
  assert.equal(summary.failed, "agents-setup");
  assert.match(summary.reason, /\.opencode\/plugins\/guard\/index\.mjs/);
});

test("the helpers: prompt marks, the judgement, the children's environment and the summary", () => {
  assert.equal(promptSign("? Continue [Y/n] "), "[Y/n]");
  assert.equal(promptSign("Do you want to continue? "), "Do you want to continue?");
  assert.equal(promptSign("all done\n"), undefined);
  assert.equal(judgeRun({ code: 0, output: "fine", timedOut: false }, 0, "x"), undefined);
  assert.match(
    judgeRun({ code: 1, output: "boom", timedOut: false }, 0, "x"),
    /exited 1, expected 0/,
  );
  const env = childEnv({ CI: "true", FORCE_COLOR: "1", PATH: "/bin" });
  assert.equal(env.CI, undefined);
  assert.equal(env.FORCE_COLOR, undefined);
  assert.equal(env.PATH, "/bin");
  assert.equal(env.NO_COLOR, "1");
  const md = renderSummary({
    status: "failed",
    failed: "create-yes",
    steps: [{ name: "create-yes", status: "failed", ms: 1500, reason: "a | b" }],
  });
  assert.match(md, /failed at `create-yes`/);
  assert.match(md, /a \\\| b/);
});

test("usage and setup errors exit 2 before any step", () => {
  assert.match(readOptions([]).error, /required/);
  assert.match(
    readOptions(["--core", "c", "--template", "t", "--out", "o", "--step-timeout", "0"]).error,
    /whole number/,
  );
  const root = mkdtempSync(join(tmpdir(), "headless-smoke-"));
  try {
    const usage = spawnSync(process.execPath, [SCRIPT], { encoding: "utf8" });
    assert.equal(usage.status, 2);
    const out = join(root, "out");
    writeFileSync(join(root, "marker"), "");
    const setup = spawnSync(
      process.execPath,
      [SCRIPT, "--core", root, "--template", root, "--out", out],
      { encoding: "utf8" },
    );
    assert.equal(setup.status, 2);
    assert.match(setup.stderr, /no built CLI/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
