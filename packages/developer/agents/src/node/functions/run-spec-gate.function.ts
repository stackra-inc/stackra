/**
 * Stackra file contract:
 * Purpose: `runSpecGate(args, io)`, `stackra spec gate <mode>` (ADR 0502's gate, ported from `fflow gate`):
 *            ci [--base=ref]          the agent files in sync (`stackra agents check`); the stage gate of every spec
 *                                     folder changed since the base (a ready PR's own spec at Tasked or later with
 *                                     `SPEC_GATE_REQUIRE_READY=1`); no spec under a root `specs/`; another spec's
 *                                     Status moved only with its `Refs:`; the bug lane; the lane and the tier floor;
 *                                     the scope of the branch's own spec
 *            check <dir>              the stage gate of one folder
 *            tasks <tasks.md>         the tasks lint and the task trees
 *            plan <spec.md>           the spec rules (every Impact question answered) that let a plan start
 *            lane [--base=ref]        the lane and tier floor alone
 *            branch                   the branch shape, as a warning
 *            dir [--key k] [--slug s] the branch's spec folder (printed)
 *          The branch is `STACKRA_BRANCH`, else git's. Exit 0 when nothing fails, 1 on a problem, 2 on a usage error.
 * Boundary: reads specs, tests and git only; never writes, never calls a tracker or the network (Figentra Flow's
 *           tracker comments, `run`, `baseline` and `stage` modes are not part of Stackra's gate).
 * Runtime: node
 * Governing contract: ADR 0502 (gate behaviour unchanged); ADR 0120; ADR 0065 (decision 5); STA-1945; STA-2941.
 */
import { existsSync, readdirSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";

import { atLeast } from "#core/functions/at-least.function";
import { checkBranch } from "#core/functions/check-branch.function";
import { checkBug } from "#core/functions/check-bug.function";
import { checkForeignStatus } from "#core/functions/check-foreign-status.function";
import { checkLane } from "#core/functions/check-lane.function";
import { checkScope } from "#core/functions/check-scope.function";
import { checkSpec } from "#core/functions/check-spec.function";
import { checkStage } from "#core/functions/check-stage.function";
import { checkTaskTrees } from "#core/functions/check-task-trees.function";
import { checkTasks } from "#core/functions/check-tasks.function";
import { checkTier } from "#core/functions/check-tier.function";
import { computedTier } from "#core/functions/computed-tier.function";
import { isBotBranch } from "#core/functions/is-bot-branch.function";
import { isOwnSpec } from "#core/functions/is-own-spec.function";
import { statusWordOf } from "#core/functions/status-word-of.function";
import { tierOf } from "#core/functions/tier-of.function";
import { gitOutput } from "#node/functions/git-output.function";
import { loadAgentsConfig } from "#node/functions/load-agents-config.function";
import { readIf } from "#node/functions/read-if.function";
import { specDir } from "#node/functions/spec-dir.function";
import { syncAgents } from "#node/functions/sync-agents.function";
import { testsText } from "#node/functions/tests-text.function";
import type { AgentsConfig } from "#node/types/agents-config.type";
import type { GateIo } from "#node/types/gate-io.type";

/** What every mode shares. */
type Run = { readonly io: GateIo; readonly config: AgentsConfig; readonly base: string };

/** The usage line. */
const USAGE =
  "usage: stackra spec gate ci [--base=ref] | check <dir> | tasks <tasks.md> | plan <spec.md> | lane [--base=ref] | branch | dir [--key <key>] [--slug <slug>]";

/** git's output lines, or none. */
const lines = (out: string | null): string[] => (out ?? "").split("\n").filter(Boolean);

/** The branch: `STACKRA_BRANCH`, else git's current one. */
const branchOf = (io: GateIo): string =>
  io.env.STACKRA_BRANCH || (gitOutput(io.root, ["branch", "--show-current"]) ?? "").trim();

/** The branch's own spec folder's name, if it has one. */
const ownSpec = ({ io, config }: Run, branch: string): string | undefined => {
  const dir = join(io.root, config.specsDir);
  return (existsSync(dir) ? readdirSync(dir) : []).find((f) => isOwnSpec(f, branch, config.keys));
};

/** The PR's commit messages since the base, merges excluded. */
const prCommits = ({ io, base }: Run): string[] =>
  (gitOutput(io.root, ["log", "--no-merges", "--format=%B%x00", `${base}..HEAD`]) ?? "")
    .split("\0")
    .map((c) => c.trim())
    .filter(Boolean);

/** Reports problems on stderr; returns how many. */
const report = (io: GateIo, problems: readonly string[]): number => {
  for (const p of problems) io.err(`spec-gate: ${p}`);
  return problems.length;
};

/** The stage gate of one folder; returns its problem count. */
const stageGate = ({ io, config }: Run, dir: string, requireReady = false): number => {
  const spec = join(dir, "spec.md");
  const at = relative(io.root, dir);
  const problems = existsSync(spec)
    ? checkStage(basename(dir), readIf(spec), {
        files: readdirSync(dir),
        tasks: readIf(join(dir, "tasks.md")),
        plan: readIf(join(dir, "plan.md")),
        known: config.known,
        keys: config.keys,
        rules: config.rules,
        marks: config.marks,
        words: config.words,
        warn: (w) => io.err(`spec-gate: warning: ${at}: ${w}`),
      })
    : [existsSync(dir) ? "spec.md is missing" : "no such spec folder"];
  const status = statusWordOf(readIf(spec));
  if (requireReady && !["abandoned", "superseded"].includes(status) && !atLeast(status, "tasked"))
    problems.push(
      `status ${status || "(none)"} on a ready-for-review PR: a spec PR stays a draft until Tasked (SPEC_GATE_REQUIRE_READY)`,
    );
  for (const p of problems) io.err(`spec-gate: ${at}: ${p}`);
  return problems.length;
};

/** The path segments of `n` below `parent`, or none when it is not under it. */
const under = (parent: string, n: string): string[] =>
  n.startsWith(`${parent}/`) ? n.slice(parent.length + 1).split("/") : [];

/** The spec and bug folders changed since the base, and any path still under a root `specs/`. */
const changedSpecs = ({
  io,
  config,
  base,
}: Run): { dirs: string[]; bugs: string[]; legacy: string[] } => {
  const out = gitOutput(io.root, ["diff", "--name-only", `${base}...HEAD`]);
  if (out === null) io.out(`spec-gate: no ${base} to diff against; skipping`);
  const names = lines(out);
  const features = new Set(
    names.flatMap((n) => {
      const [folder, ...rest] = under(config.specsDir, n);
      return folder && rest.length > 0 && `${config.specsDir}/${folder}` !== config.bugsDir
        ? [`${config.specsDir}/${folder}`]
        : [];
    }),
  );
  const bugs = new Set(
    names.flatMap((n) => {
      const [folder, ...rest] = under(config.bugsDir, n);
      return folder && rest.length > 0 ? [`${config.bugsDir}/${folder}`] : [];
    }),
  );
  return {
    dirs: [...features].map((f) => join(io.root, f)).filter((p) => existsSync(p)),
    bugs: [...bugs].filter((p) => existsSync(join(io.root, p))),
    legacy: names.filter((n) => n.startsWith("specs/") && existsSync(join(io.root, n))),
  };
};

/** Spec keys that exist, and the `[<KEY>]` keys of any tasks.md (phase and task sub-issues). */
const specIndex = ({ io, config }: Run): { specKeys: Set<string>; taskKeys: Set<string> } => {
  const base = join(io.root, config.specsDir);
  const folders = existsSync(base) ? readdirSync(base) : [];
  const task = new RegExp(String.raw`\[(${config.keys.pattern})\]`, "gi");
  return {
    specKeys: new Set(folders.flatMap((f) => config.keys.folderKey(f) ?? [])),
    taskKeys: new Set(
      folders.flatMap((f) =>
        [...readIf(join(base, f, "tasks.md")).matchAll(task)].map((m) =>
          (m[1] ?? "").toLowerCase(),
        ),
      ),
    ),
  };
};

/** The lane and, for a branch that is not a bot's, the tier floor against its own spec. */
const laneGate = (run: Run): string[] => {
  const { io, config, base } = run;
  const branch = branchOf(io);
  const lane = checkLane({
    commits: prCommits(run),
    branch,
    ...specIndex(run),
    scheme: config.keys,
    specsDir: config.specsDir,
  });
  // A version PR only bumps versions and changelogs, so it has no spec to hold a tier (STA-2222).
  if (isBotBranch(branch)) return lane;
  // ADR 0502: the diff's floor against the branch's own spec; none is trivial, a spec without a tier is exempt.
  const own = ownSpec(run, branch);
  const declared =
    own === undefined ? undefined : tierOf(readIf(join(io.root, config.specsDir, own, "spec.md")));
  if (own !== undefined && declared === undefined) return lane;
  const changes = lines(gitOutput(io.root, ["diff", "--name-status", `${base}...HEAD`])).map(
    (row) => {
      const [status = "", ...paths] = row.split("\t");
      return { status, path: paths.at(-1) ?? "" };
    },
  );
  const computed = computedTier(changes, config.rules);
  return [...lane, ...checkTier({ declared, computed: computed.tier, reasons: computed.reasons })];
};

/** FR-30: the branch's own spec against the PR's diff; its warnings go to stderr. */
const scopeGate = (run: Run): string[] => {
  const { io, config, base } = run;
  const own = ownSpec(run, branchOf(io));
  if (own === undefined) return [];
  const dir = join(io.root, config.specsDir, own);
  const { problems, warnings } = checkScope(
    readIf(join(dir, "spec.md")),
    readIf(join(dir, "tasks.md")),
    lines(gitOutput(io.root, ["diff", "--name-only", `${base}...HEAD`])),
    config.specsDir,
  );
  for (const w of warnings) io.err(`spec-gate: warning: ${w}`);
  return problems;
};

/** Another spec's Status moved only with its `Refs:`, for every changed folder. */
const foreignStatusGate = (run: Run, dirs: readonly string[]): string[] => {
  const { io, config, base } = run;
  const mergeBase = (gitOutput(io.root, ["merge-base", base, "HEAD"]) ?? "").trim();
  if (!mergeBase) return [];
  const branch = branchOf(io);
  const commits = prCommits(run);
  return dirs.flatMap((dir) =>
    checkForeignStatus({
      folder: basename(dir),
      before:
        gitOutput(io.root, ["show", `${mergeBase}:${relative(io.root, join(dir, "spec.md"))}`]) ??
        "",
      after: readIf(join(dir, "spec.md")),
      branch,
      commits,
      keys: config.keys,
    }),
  );
};

/** `ci`. */
const ci = (run: Run): number => {
  const { io, config } = run;
  let failures = 0;
  const projection = syncAgents(io.root, { check: true });
  for (const p of [...projection.broken, ...projection.conflict, ...projection.drift]) {
    io.err(`spec-gate: agents: ${p} (run \`stackra agents sync\`)`);
    failures++;
  }
  const { dirs, legacy, bugs } = changedSpecs(run);
  for (const p of legacy) {
    io.err(`spec-gate: ${p}: specs live in ${config.specsDir}/<key>-<slug>/, not specs/`);
    failures++;
  }
  const requireReady = io.env.SPEC_GATE_REQUIRE_READY === "1";
  const branch = branchOf(io);
  for (const dir of dirs)
    failures += stageGate(run, dir, requireReady && isOwnSpec(basename(dir), branch, config.keys));
  failures += report(io, foreignStatusGate(run, dirs));
  if (bugs.length > 0) {
    const tests = testsText(io.root);
    for (const b of bugs)
      failures += report(io, checkBug(basename(b), tests, config.keys, config.bugsDir));
  }
  failures += report(io, laneGate(run));
  failures += report(io, scopeGate(run));
  if (failures > 0) io.err(`spec-gate: blocked: ${failures} problem(s)`);
  else io.out("spec-gate: approved: the specs pass");
  return failures > 0 ? 1 : 0;
};

/** `tasks <tasks.md>`. */
const tasks = ({ io, config }: Run, file: string): number => {
  const dir = dirname(file);
  const text = readIf(file);
  const trees = checkTaskTrees(
    readIf(join(dir, "spec.md")),
    readIf(join(dir, "plan.md")),
    text,
    basename(dir),
    config.specsDir,
  );
  for (const w of trees.warnings) io.err(`spec-gate: warning: ${w}`);
  const problems = [
    ...checkTasks(text, {
      spec: readIf(join(dir, "spec.md")),
      plan: readIf(join(dir, "plan.md")),
      known: config.known,
      rules: config.rules,
    }),
    ...trees.problems,
  ];
  return report(io, problems) > 0 ? 1 : 0;
};

/** The value after `--<name>` (or in `--<name>=v`). */
const flag = (args: readonly string[], name: string): string | undefined => {
  const eq = args.find((a) => a.startsWith(`--${name}=`));
  if (eq !== undefined) return eq.slice(name.length + 3);
  const i = args.indexOf(`--${name}`);
  return i === -1 ? undefined : args[i + 1];
};

/**
 * Runs one mode.
 *
 * @param args - the mode and its arguments (`["ci", "--base=origin/main"]`).
 * @param io - the root, the environment and the output streams.
 * @returns the exit code.
 * @example
 * runSpecGate(["ci"], { root, env: process.env, out: console.log, err: console.error }); // 0
 */
export function runSpecGate(args: readonly string[], io: GateIo): number {
  const [mode, arg] = args;
  const config = loadAgentsConfig(io.root);
  const run: Run = { io, config, base: flag(args, "base") ?? "origin/main" };
  if (mode === "ci") return ci(run);
  if (mode === "check" && arg) return stageGate(run, resolve(io.root, arg)) > 0 ? 1 : 0;
  if (mode === "tasks" && arg) return tasks(run, resolve(io.root, arg));
  if (mode === "plan" && arg) {
    const file = resolve(io.root, arg);
    const problems = checkSpec(readIf(file), config.keys, config.rules);
    for (const p of problems) io.err(`spec-gate: ${relative(io.root, file)}: ${p}`);
    return problems.length > 0 ? 1 : 0;
  }
  if (mode === "lane") return report(io, laneGate(run)) > 0 ? 1 : 0;
  if (mode === "branch") {
    for (const p of checkBranch(branchOf(io), config.keys))
      io.err(`spec-gate: warning: ${p} (fine for a PR labelled chore-lane; check-pr enforces it)`);
    return 0;
  }
  if (mode === "dir") {
    const found = specDir({
      root: io.root,
      config,
      branch: (gitOutput(io.root, ["branch", "--show-current"]) ?? "").trim(),
      key: flag(args, "key"),
      slug: flag(args, "slug"),
    });
    if ("error" in found) {
      io.err(`spec-gate: ${found.error}${found.fix ? `; pass ${found.fix}` : ""}`);
      return 1;
    }
    io.out(found.dir);
    return 0;
  }
  io.err(USAGE);
  return 2;
}
