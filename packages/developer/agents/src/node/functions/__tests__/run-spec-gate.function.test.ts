/**
 * Stackra file contract:
 * Purpose: unit tests of `runSpecGate` over a real git repository: `ci` passes a clean branch and reports a changed
 *          spec's stage problems, a moved foreign status, a feat commit with no spec, a tier below the floor, a bug
 *          folder without its test and agent-file drift; `tasks`, `plan`, `check`, `branch`, `dir` and a usage error.
 * Boundary: test only; writes a temporary repository under the OS temp directory and runs git in it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0502; ADR 0120; ADR 0022 (test placement); STA-2941.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { beforeEach, describe, expect, it } from "@stackra/testing";

import { runSpecGate } from "#node/functions/run-spec-gate.function";

// @covers sta-2941:AC-003

let root = "";

/** Writes files under the repository. */
const put = (files: Readonly<Record<string, string>>): void => {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
};

/** Runs git in the repository. */
const git = (...args: string[]): string =>
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], {
    cwd: root,
    encoding: "utf8",
  });

/** Commits everything with `message`. */
const commit = (message: string): void => {
  git("add", "-A");
  git("commit", "-q", "-m", message);
};

/** Runs the gate on `branch`; returns its code and lines. */
const gate = (args: string[], branch = "figentra/sta-1-x", env: Record<string, string> = {}) => {
  const out: string[] = [];
  const err: string[] = [];
  const code = runSpecGate(args, {
    root,
    env: { STACKRA_BRANCH: branch, ...env },
    out: (l) => out.push(l),
    err: (l) => err.push(l),
  });
  return { code, out, err };
};

const CONFIG =
  "tracker:\n  kind: linear\n  team: STA\n  branchPrefix: figentra\nspecs:\n  rules: neutral\n";

/** A neutral-rules spec at Tasked. */
const SPEC = `**Status**: Tasked

**Linear**: STA-1

**Clarifications status**: complete

## Status history

- 2026-11-20 → Clarified
- 2026-11-21 → Planned
- 2026-11-22 → Tasked
`;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "spec-gate-"));
  git("init", "-q", "-b", "main");
  put({ ".agents/agents.yaml": CONFIG, "README.md": "x\n" });
  commit("chore: base");
});

describe("runSpecGate ci", () => {
  it("passes a branch that changes nothing a gate reads", () => {
    put({ "README.md": "y\n" });
    commit("chore: docs");
    expect(gate(["ci", "--base=main~1"])).toEqual({
      code: 0,
      out: ["spec-gate: approved: the specs pass"],
      err: [],
    });
  });

  it("reports a changed spec's stage problems and a moved foreign status", () => {
    put({ ".agents/specs/sta-9-other/spec.md": SPEC.replace("STA-1", "STA-9") });
    commit("chore: add sta-9");
    put({
      ".agents/specs/sta-1-x/spec.md": SPEC,
      ".agents/specs/sta-9-other/spec.md": SPEC.replace("STA-1", "STA-9").replace(
        "Tasked\n\n**Linear",
        "Done\n\n**Linear",
      ),
    });
    commit("chore: specs");
    const run = gate(["ci", "--base=main~1"]);
    expect(run.code).toBe(1);
    expect(run.err).toEqual(
      expect.arrayContaining([
        "spec-gate: .agents/specs/sta-1-x: status tasked needs plan.md",
        "spec-gate: .agents/specs/sta-1-x: status tasked needs tasks.md",
        expect.stringMatching(
          /^spec-gate: sta-9-other: this PR changes another spec's Status line/,
        ),
        expect.stringMatching(/^spec-gate: blocked: \d+ problem\(s\)$/),
      ]),
    );
  });

  it("requires the own spec at Tasked on a ready PR", () => {
    put({
      ".agents/specs/sta-1-x/spec.md": SPEC.replace("**Status**: Tasked", "**Status**: Draft"),
    });
    commit("chore: draft");
    const run = gate(["ci", "--base=main~1"], "figentra/sta-1-x", { SPEC_GATE_REQUIRE_READY: "1" });
    expect(run.err).toContain(
      "spec-gate: .agents/specs/sta-1-x: status draft on a ready-for-review PR: a spec PR stays a draft until Tasked (SPEC_GATE_REQUIRE_READY)",
    );
  });

  it("reports a feat commit that reaches no spec, a bug without its test and agent-file drift", () => {
    put({
      ".agents/specs/bugs/sta-5-crash/README.md": "the crash\n",
      ".claude/agents/.keep": "",
      ".agents/agents/a.md": "---\ndescription: An agent.\n---\n# a\n",
    });
    commit("feat: new thing");
    const run = gate(["ci", "--base=main~1"], "figentra/sta-2-thing");
    expect(run.code).toBe(1);
    expect(run.err).toEqual(
      expect.arrayContaining([
        "spec-gate: agents: .claude/agents/a.md: missing (run `stackra agents sync`)",
        "spec-gate: .agents/specs/bugs/sta-5-crash: no regression test carries `@covers sta-5:BUG`",
        expect.stringMatching(/^spec-gate: lane: 1 feat commit\(s\)/),
      ]),
    );
  });

  it("reports the tier floor under the stackra rules", () => {
    put({ ".agents/agents.yaml": CONFIG.replace("neutral", "stackra") });
    commit("chore: stackra rules");
    put({ "packages/x/y/package.json": "{}\n" });
    commit("chore: a package");
    expect(gate(["lane", "--base=main~1"], "figentra/sta-3-pkg").err).toEqual([
      "spec-gate: tier: the diff needs at least big (a new service or package: packages/x/y/package.json), but the branch has no spec (trivial) (ADR 0502)",
    ]);
  });

  it("says when the base does not exist", () => {
    expect(gate(["ci", "--base=nope"]).out).toContain(
      "spec-gate: no nope to diff against; skipping",
    );
  });
});

describe("runSpecGate modes", () => {
  it("checks a folder, a tasks file and a spec's questionnaire", () => {
    put({
      ".agents/specs/sta-1-x/spec.md": SPEC,
      ".agents/specs/sta-1-x/tasks.md": "- [ ] T001 a — covers: AC-001\n",
    });
    expect(gate(["check", ".agents/specs/sta-1-x"]).err).toEqual([
      "spec-gate: .agents/specs/sta-1-x: status tasked needs plan.md",
      "spec-gate: .agents/specs/sta-1-x: tasks.md:1: T001 covers AC-001, which spec.md and plan.md do not define",
    ]);
    expect(gate(["tasks", ".agents/specs/sta-1-x/tasks.md"]).err).toEqual([
      "spec-gate: tasks.md:1: T001 covers AC-001, which spec.md and plan.md do not define",
    ]);
    expect(gate(["plan", ".agents/specs/sta-1-x/spec.md"]).code).toBe(0);
    expect(gate(["plan", "README.md"]).code).toBe(1);
  });

  it("warns about the branch shape and prints the branch's spec folder", () => {
    expect(gate(["branch"], "my-branch")).toEqual({
      code: 0,
      out: [],
      err: [
        "spec-gate: warning: branch `my-branch` is not `figentra/sta-<n>-<slug>` (the tracker's branch name) (fine for a PR labelled chore-lane; check-pr enforces it)",
      ],
    });
    git("checkout", "-q", "-b", "figentra/sta-4-new");
    expect(gate(["dir", "--slug", "new"]).out).toEqual([".agents/specs/sta-4-new"]);
    expect(gate(["dir", "--key", "nothing"]).err).toEqual([
      "spec-gate: no issue key in --key nothing; pass --key <key>",
    ]);
  });

  it("answers 2 with the usage for an unknown mode", () => {
    const run = gate(["nope"]);
    expect(run.code).toBe(2);
    expect(run.err[0]).toMatch(/^usage: stackra spec gate ci/);
  });
});
