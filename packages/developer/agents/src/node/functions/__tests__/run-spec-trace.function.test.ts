/**
 * Stackra file contract:
 * Purpose: unit tests of `runSpecTrace` over a real git repository: `ci` checks drift at Implementing and the trace
 *          rules at Done for the spec folders the diff changes, `trace` prints the matrix (and JSON), `drift` checks one
 *          folder, and an unknown mode is a usage error.
 * Boundary: test only; writes a temporary repository under the OS temp directory and runs git in it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0120; ADR 0502; STA-348; ADR 0022 (test placement); STA-2941.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { beforeEach, describe, expect, it } from "@stackra/testing";

import { runSpecTrace } from "#node/functions/run-spec-trace.function";

// @covers sta-2941:AC-004

let root = "";

const put = (files: Readonly<Record<string, string>>): void => {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
};

const git = (...args: string[]): string =>
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], {
    cwd: root,
    encoding: "utf8",
  });

const trace = (args: string[]) => {
  const out: string[] = [];
  const err: string[] = [];
  const code = runSpecTrace(args, {
    root,
    env: {},
    out: (l) => out.push(l),
    err: (l) => err.push(l),
  });
  return { code, out, err };
};

/** A spec at `status` that names packages/a/b in its Impact. */
const spec = (status: string): string =>
  `**Status**: ${status}\n\n## Impact\n\n- **Packages touched**: packages/a/b\n\n- **FR-001**: THE x SHALL y.\n- **SC-001**: y — verified by: unit\n`;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "spec-trace-"));
  git("init", "-q", "-b", "main");
  put({ ".agents/agents.yaml": "tracker:\n  kind: linear\n  team: STA\n" });
  git("add", "-A");
  git("commit", "-q", "-m", "chore: base");
});

describe("runSpecTrace", () => {
  it("checks drift at Implementing and the trace at Done", () => {
    put({
      ".agents/specs/sta-1-x/spec.md": spec("Implementing"),
      ".agents/specs/sta-1-x/tasks.md":
        "- [x] T001 in `packages/a/b/src/gone.ts` — covers: FR-001\n",
      "packages/c/d/src/x.ts": "x\n",
    });
    git("add", "-A");
    git("commit", "-q", "-m", "feat: x");
    expect(trace(["ci", "--base=main~1"])).toEqual({
      code: 1,
      out: [],
      err: [
        "spec-trace: .agents/specs/sta-1-x: the diff changes `packages/c/d`, which no spec in the diff names in its Impact",
        "spec-trace: .agents/specs/sta-1-x: T001 is ticked, but its path `packages/a/b/src/gone.ts` does not exist",
      ],
    });
    put({ ".agents/specs/sta-1-x/spec.md": spec("Done"), "packages/a/b/src/gone.ts": "x\n" });
    git("add", "-A");
    git("commit", "-q", "-m", "feat: y");
    expect(trace(["ci", "--base=main~1"]).err).toEqual([
      "spec-trace: .agents/specs/sta-1-x: FR-001 has no test carrying `@covers sta-1:FR-001` (directly or via a P-###)",
    ]);
    put({ "packages/a/b/src/__tests__/x.test.ts": "// @covers sta-1:FR-001\n" });
    git("add", "-A");
    git("commit", "-q", "-m", "test: x");
    expect(trace(["ci", "--base=main~2"]).code).toBe(0);
  });

  it("prints a folder's matrix and drift, and refuses an unknown mode", () => {
    put({ ".agents/specs/sta-1-x/spec.md": spec("Draft") });
    expect(trace(["trace", ".agents/specs/sta-1-x"]).out).toEqual([
      "FR-001  tasks: —  tests: no",
      "SC-001  verified by: unit",
      "tasks done: 0 of 0",
    ]);
    expect(JSON.parse(trace(["trace", ".agents/specs/sta-1-x", "--json"]).out[0] ?? "{}").key).toBe(
      "sta-1",
    );
    expect(trace(["drift", ".agents/specs/sta-1-x", "--base=nope"])).toEqual({
      code: 0,
      out: ["spec-trace: no nope to diff against; skipping"],
      err: [],
    });
    expect(trace(["nope"]).code).toBe(2);
  });
});
