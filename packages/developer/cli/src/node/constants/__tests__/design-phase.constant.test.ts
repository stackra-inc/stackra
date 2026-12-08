/**
 * Stackra file contract:
 * Purpose: unit tests of the `design` phase: skipped in the core repository and in an app with no `boards/` or
 *          `screens/` folder; "not installed" when no checker is configured or it cannot start; the checker named by
 *          `STACKRA_DESIGN_CHECK`, else the workspace's `stackra-design-check`, runs as `--json <folder>…`; each of its
 *          findings (warnings too: zero findings is the bar) is an error at its file and line; output that is not a
 *          report is one exit finding; `--affected` checks only the folders that hold a changed file.
 * Boundary: test only; `checkoutKind` and `runCaptured` are replaced, so no checker runs; folders are real.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0282 (decision 3); STA-3633.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DESIGN_PHASE } from "#node/constants/design-phase.constant";
import { captureIo } from "#node/functions/capture-io.function";
import type { CheckRun } from "#node/types/check-run.type";
import type { ToolOutput } from "#node/types/tool-output.type";

const state = vi.hoisted(() => ({
  kind: "app" as "core" | "app",
  calls: [] as { command: string; args: readonly string[] }[],
  outputs: [] as (ToolOutput | undefined)[],
}));

vi.mock("#node/functions/checkout-kind.function", () => ({ checkoutKind: () => state.kind }));
vi.mock("#node/functions/run-captured.function", () => ({
  runCaptured: async (command: string, args: readonly string[]) => {
    state.calls.push({ command, args });
    return state.outputs.shift();
  },
}));

/** A folder holding `files` (path to contents). */
function tree(files: Readonly<Record<string, string>>): string {
  const root = mkdtempSync(join(tmpdir(), "design-"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

/** A run over `root`. */
const runIn = (root: string, files?: readonly string[]): CheckRun => ({
  root,
  fix: false,
  files,
  base: undefined,
  ci: false,
  io: captureIo().io,
});

/** An app with a board folder and a screens folder. */
const APP = {
  "apps/web/boards/orders.board.tsx": "export {};\n",
  "apps/web/src/screens/orders-screen.tsx": "export {};\n",
};

beforeEach(() => {
  state.kind = "app";
  state.calls = [];
  state.outputs = [];
  vi.stubEnv("STACKRA_DESIGN_CHECK", "design-check");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("the design phase", () => {
  it("is skipped in the core repository and where there is nothing to check", async () => {
    state.kind = "core";
    expect(await DESIGN_PHASE.run(runIn(tree(APP)))).toEqual({
      findings: [],
      skipped: "the core repository",
    });
    state.kind = "app";
    expect(await DESIGN_PHASE.run(runIn(tree({ "apps/web/src/a.ts": "" })))).toEqual({
      findings: [],
      skipped: "no boards or screens",
    });
  });

  it("is not installed when no checker is configured or it cannot start", async () => {
    const notInstalled = { findings: [], skipped: "not installed", notInstalled: true };
    vi.stubEnv("STACKRA_DESIGN_CHECK", "");
    expect(await DESIGN_PHASE.run(runIn(tree(APP)))).toEqual(notInstalled);
    vi.stubEnv("STACKRA_DESIGN_CHECK", "design-check");
    state.outputs = [undefined];
    expect(await DESIGN_PHASE.run(runIn(tree(APP)))).toEqual(notInstalled);
  });

  it("runs the workspace's checker when no variable names one", async () => {
    vi.stubEnv("STACKRA_DESIGN_CHECK", "");
    const root = tree({ ...APP, "node_modules/.bin/stackra-design-check": "#!/bin/sh\n" });
    state.outputs = [{ code: 0, stdout: '{"ok":true,"files":[],"findings":[]}', stderr: "" }];
    expect(await DESIGN_PHASE.run(runIn(root))).toEqual({ findings: [] });
    expect(state.calls[0]?.command).toBe(join(root, "node_modules/.bin/stackra-design-check"));
  });

  it("makes every checker finding an error at its file and line", async () => {
    const report = {
      ok: false,
      files: ["apps/web/boards/orders.board.tsx"],
      findings: [
        {
          file: "apps/web/boards/orders.board.tsx",
          line: 12,
          rule: "unknown-icon",
          severity: "error",
          message: "No icon named sigma.",
        },
        {
          file: "apps/web/src/screens/orders-screen.tsx",
          line: 0,
          rule: "path",
          severity: "warning",
          message: "Not checked.",
        },
      ],
    };
    state.outputs = [{ code: 1, stdout: JSON.stringify(report), stderr: "" }];
    const { findings } = await DESIGN_PHASE.run(runIn(tree(APP)));
    expect(state.calls[0]).toEqual({
      command: "design-check",
      args: ["--json", "apps/web/boards", "apps/web/src/screens"],
    });
    expect(findings.map((f) => [f.path, f.line, f.rule, f.severity, f.message])).toEqual([
      ["apps/web/boards/orders.board.tsx", 12, "unknown-icon", "error", "No icon named sigma."],
      ["apps/web/src/screens/orders-screen.tsx", null, "path", "error", "Not checked. (a warning)"],
    ]);
  });

  it("reports output that is not a report as one exit finding", async () => {
    state.outputs = [{ code: 2, stdout: "", stderr: "boom\n" }];
    const { findings } = await DESIGN_PHASE.run(runIn(tree(APP)));
    expect(findings.map((f) => [f.rule, f.message])).toEqual([
      ["exit", "design_check exited 2: boom"],
    ]);
  });

  it("checks only the folders that hold a changed file with --affected", async () => {
    state.outputs = [{ code: 0, stdout: '{"ok":true,"files":[],"findings":[]}', stderr: "" }];
    await DESIGN_PHASE.run(runIn(tree(APP), ["apps/web/boards/orders.board.tsx"]));
    expect(state.calls[0]?.args).toEqual(["--json", "apps/web/boards"]);
    expect(await DESIGN_PHASE.run(runIn(tree(APP), ["README.md"]))).toEqual({ findings: [] });
  });
});
