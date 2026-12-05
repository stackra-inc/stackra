/**
 * Stackra file contract:
 * Purpose: unit tests of `RefusalsCommand`: it writes `refusals.json` and the docs page in the framework repository
 *          and then `--check` passes; `--check` on a stale page is a failed row naming `stackra refusals` and exits 1
 *          (the findings are the `--json` data); outside the framework repository a write exits 1 without writing and
 *          `--check` says "not applicable", never "current".
 * Boundary: test only; runs the command on the console against fixture workspaces in the OS temp directory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0506; STA-3294 question 8 (the published refusal catalogue).
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runCommandForTest } from "@stackra/console/testing";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { RefusalsCommand } from "#node/commands/refusals.command";
import { REFUSAL_OUTPUTS } from "#node/refusals/constants/refusal-outputs.constant";
import { refusalOutputs } from "#node/refusals/functions/refusal-outputs.function";

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "refusals-command-"));
  writeFileSync(join(root, "pnpm-workspace.yaml"), "packages: []\n");
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

/** Makes the fixture a framework repository: the gen package and the docs folder exist. */
const framework = (): void => {
  mkdirSync(join(root, REFUSAL_OUTPUTS.gen), { recursive: true });
  writeFileSync(join(root, REFUSAL_OUTPUTS.gen, "package.json"), "{}");
  mkdirSync(join(root, "apps/docs/src/docs/build"), { recursive: true });
};

describe("RefusalsCommand", () => {
  it("writes the JSON and the docs page, after which --check passes", async () => {
    framework();
    const written = await runCommandForTest([RefusalsCommand], ["refusals"], { cwd: root });
    expect(written.exitCode).toBe(0);
    for (const { path, text } of refusalOutputs())
      expect(readFileSync(join(root, path), "utf8")).toBe(text);

    const checked = await runCommandForTest([RefusalsCommand], ["refusals", "--check"], {
      cwd: root,
    });
    expect(checked.exitCode).toBe(0);
    expect(checked.stdout).toContain("the refusal catalogue is current");
  });

  it("fails --check on a stale page and names the command", async () => {
    framework();
    await runCommandForTest([RefusalsCommand], ["refusals"], { cwd: root });
    writeFileSync(join(root, REFUSAL_OUTPUTS.page), "stale\n");
    const checked = await runCommandForTest([RefusalsCommand], ["refusals", "--check", "--json"], {
      cwd: root,
    });
    expect(checked.exitCode).toBe(1);
    expect(checked.json).toEqual({
      ok: false,
      data: [
        {
          dir: REFUSAL_OUTPUTS.page,
          text: "is out of date with gen's REFUSAL_CATALOGUE: run `stackra refusals` and commit it",
        },
      ],
    });
  });

  it("writes nothing outside the framework repository", async () => {
    const result = await runCommandForTest([RefusalsCommand], ["refusals"], { cwd: root });
    expect(result.exitCode).toBe(1);
    expect(existsSync(join(root, REFUSAL_OUTPUTS.json))).toBe(false);
  });

  it("reports --check as not applicable outside the framework repository, never as current", async () => {
    const checked = await runCommandForTest([RefusalsCommand], ["refusals", "--check"], {
      cwd: root,
    });
    expect(checked.exitCode).toBe(0);
    expect(checked.stdout).toContain("not applicable");
    expect(checked.stdout).not.toContain("current");
    const json = await runCommandForTest([RefusalsCommand], ["refusals", "--check", "--json"], {
      cwd: root,
    });
    expect(json.json).toEqual({ ok: true, data: { applicable: false, findings: [] } });
  });
});
