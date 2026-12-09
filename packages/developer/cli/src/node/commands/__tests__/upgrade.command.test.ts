/**
 * Stackra file contract:
 * Purpose: unit tests of `UpgradeCommand` on the console over a throwaway app on 0.36.1 (one service pin on 0.35.0):
 *          with no `--to` it moves to the registry's latest release (read from the app's own registry setting), moves
 *          every pin (`@stackra-pro/*` too), edits no source file, runs `pnpm install`, the codemod's step in the
 *          service and `stackra gen` through the process port, then prints the 0.37 upgrade note; `--dry-run` writes
 *          and runs nothing and prints the diffs and the note; `--no-install` writes and prints the commands; a failed
 *          command exits 1, runs nothing after it and names the re-run; a dirty tree, an inexact version and an
 *          unknown codemod exit 2; an app already on the target exits 0; `--list` prints the codemods.
 * Boundary: test only; the process port is a memory driver and `httpCatalogueClient` is mocked, so nothing is
 *           installed, no git runs and no network is reached. The registry is swapped for `TEST_CODEMOD`. Writes the
 *           app under the OS temp folder and removes it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0199 (decision 2); ADR 0013 (decision 5); STA-145.
 */
import type { CatalogueItem } from "@stackra/skills/contracts";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { MemoryProcessRunnerDriver, runCommandForTest } from "@stackra/console/testing";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { UpgradeCommand } from "#node/commands/upgrade.command";
import { httpCatalogueClient } from "#node/functions/http-catalogue-client.function";
import { CONSUMER_FILES } from "#node/upgrade/functions/__tests__/consumer-files";
import { TEST_CODEMOD } from "#node/upgrade/functions/__tests__/test-codemod";
import { fixtureWorkspace } from "#node/upgrade/functions/__tests__/fixture-workspace";

vi.mock("#node/functions/http-catalogue-client.function", () => ({ httpCatalogueClient: vi.fn() }));
vi.mock("#node/upgrade/constants/upgrade-codemods.constant", async () => ({
  UPGRADE_CODEMODS: [(await import("#node/upgrade/functions/__tests__/test-codemod")).TEST_CODEMOD],
}));

let root: string;
let remove: () => void;
let origins: string[];

beforeEach(() => {
  ({ root, remove } = fixtureWorkspace(CONSUMER_FILES));
  origins = [];
  vi.mocked(httpCatalogueClient).mockImplementation(({ origin }) => {
    origins.push(origin);
    return {
      item: async (name: string) =>
        name === "@stackra/cli" ? ({ name, latest: "0.37.0" } as CatalogueItem) : null,
      tarball: async () => {
        throw new Error("not read");
      },
    };
  });
});

afterEach(() => remove());

const read = (path: string) => readFileSync(join(root, path), "utf8");

/** A process port where git reports a clean tree and every command succeeds, unless overridden. */
const processes = (overrides: Readonly<Record<string, { code: number; output?: string }>> = {}) => {
  const runner = new MemoryProcessRunnerDriver()
    .on("git status --porcelain", { code: 0, output: "" })
    .on("pnpm install", { code: 0 })
    .on("pnpm exec stackra prepare", { code: 0 })
    .on("pnpm exec stackra gen", { code: 0 });
  for (const [line, result] of Object.entries(overrides)) runner.on(line, result);
  return runner;
};

describe("UpgradeCommand", () => {
  it("moves to the registry's latest, installs, runs the step and gen, then prints the notes", async () => {
    writeFileSync(join(root, ".npmrc"), "@stackra:registry=https://npm.acme.test/\n");
    const process = processes();
    const result = await runCommandForTest([UpgradeCommand], ["upgrade"], { cwd: root, process });
    expect(result.exitCode, result.stderr).toBe(0);
    // The registry and the version come from the app's own setting.
    expect(origins).toEqual(["https://npm.acme.test/"]);
    expect(read("pnpm-workspace.yaml")).toContain('"@stackra/actions": 0.37.0');
    expect(read("pnpm-workspace.yaml")).toContain('"@stackra-pro/ui": 0.37.0');
    expect(read("pnpm-workspace.yaml")).not.toContain("0.36.1");
    expect(read("services/orders/package.json")).toContain('"@stackra/identity": "^0.37.0"');
    for (const path of [
      "services/orders/src/security.ts",
      "apps/console/src/editor.tsx",
      "apps/console/.stackra/gen/clients.ts",
    ])
      expect(read(path), path).toBe(CONSUMER_FILES[path]);
    expect(process.calls.map((call) => `${call.cwd}: ${call.line}`)).toEqual([
      `${root}: git status --porcelain`,
      `${root}: pnpm install`,
      `${join(root, "services/orders")}: pnpm exec stackra prepare`,
      `${root}: pnpm exec stackra gen`,
    ]);
    expect(result.stdout).toContain("stackra upgrade 0.35.0 → 0.37.0");
    expect(result.stdout).toContain("Upgrade to 0.37 (pending)");
    expect(result.stdout).toContain("- Regenerate:");
    expect(result.stdout).toContain("moved to 0.37.0: 2 files changed");
  });

  it("answers the plan, the notes, the edits and the runs as --json", async () => {
    const result = await runCommandForTest(
      [UpgradeCommand],
      ["upgrade", "--to", "0.37.0", "--json"],
      { cwd: root, process: processes() },
    );
    expect(result.exitCode).toBe(0);
    expect(origins).toEqual([]);
    const data = (result.json as { data: Record<string, unknown> }).data;
    expect(data["from"]).toBe("0.35.0");
    expect(data["edits"]).toEqual([
      { file: "pnpm-workspace.yaml", by: ["versions"] },
      { file: "services/orders/package.json", by: ["versions"] },
    ]);
    expect((data["codemods"] as { id: string }[]).map((codemod) => codemod.id)).toEqual([
      TEST_CODEMOD.id,
    ]);
    expect(data["notes"]).toEqual([
      expect.objectContaining({ line: "0-37", version: "0.37.0", pending: true, held: true }),
    ]);
  });

  it("prints the diffs and the notes under --dry-run, and writes and runs nothing", async () => {
    const process = processes();
    const result = await runCommandForTest(
      [UpgradeCommand],
      ["upgrade", "--to", "0.37.0", "--dry-run"],
      { cwd: root, process },
    );
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("stackra upgrade 0.35.0 → 0.37.0 (dry run)");
    expect(result.stdout).toContain('+    "@stackra/actions": 0.37.0');
    expect(result.stdout).toContain("services/orders: pnpm exec stackra prepare");
    expect(result.stdout).toContain("pnpm exec stackra gen");
    expect(result.stdout).toContain("Upgrade to 0.37 (pending)");
    expect(process.calls).toEqual([]);
    for (const [path, text] of Object.entries(CONSUMER_FILES)) expect(read(path)).toBe(text);
  });

  it("writes the edits and prints the commands under --no-install", async () => {
    const process = processes();
    const result = await runCommandForTest(
      [UpgradeCommand],
      ["upgrade", "--to", "0.37.0", "--no-install"],
      { cwd: root, process },
    );
    expect(result.exitCode).toBe(0);
    expect(read("pnpm-workspace.yaml")).toContain('"@stackra/ui": 0.37.0');
    expect(process.calls.map((call) => call.line)).toEqual(["git status --porcelain"]);
    expect(result.stdout).toContain("Run next");
    expect(result.stdout).toContain("services/orders: pnpm exec stackra prepare");
  });

  it("exits 1 when a command fails, runs nothing after it and names the re-run", async () => {
    const process = processes({
      "pnpm install": { code: 1, output: "ERR_PNPM_NO_MATCHING_VERSION" },
    });
    const result = await runCommandForTest([UpgradeCommand], ["upgrade", "--to", "0.37.0"], {
      cwd: root,
      process,
    });
    expect(result.exitCode).toBe(1);
    expect(process.calls.map((call) => call.line)).toEqual([
      "git status --porcelain",
      "pnpm install",
    ]);
    expect(result.stderr).toContain("pnpm install failed");
    expect(result.stderr).toContain("pnpm exec stackra gen");
    expect(result.stderr).toContain("stackra upgrade --from 0.35.0 --to 0.37.0 --allow-dirty");
    // The re-run it names runs every step on the edited tree.
    const again = processes({
      "git status --porcelain": { code: 0, output: " M pnpm-workspace.yaml\n" },
    });
    const rerun = await runCommandForTest(
      [UpgradeCommand],
      ["upgrade", "--from", "0.35.0", "--to", "0.37.0", "--allow-dirty"],
      { cwd: root, process: again },
    );
    expect(rerun.exitCode).toBe(0);
    expect(again.calls.map((call) => call.line)).toEqual([
      "pnpm install",
      "pnpm exec stackra prepare",
      "pnpm exec stackra gen",
    ]);
    expect(rerun.stdout).toContain("moved to 0.37.0: 0 files changed");
  });

  it("refuses a dirty tree, an inexact version and an unknown codemod with exit 2, writing nothing", async () => {
    const dirty = processes({ "git status --porcelain": { code: 0, output: " M package.json\n" } });
    const cases = [
      { argv: ["upgrade", "--to", "0.37.0"], process: dirty, says: "uncommitted changes" },
      { argv: ["upgrade", "--to", "latest"], process: processes(), says: "exact version" },
      {
        argv: ["upgrade", "--to", "0.37.0", "--only", "nope"],
        process: processes(),
        says: "unknown codemod nope",
      },
    ];
    for (const { argv, process, says } of cases) {
      const result = await runCommandForTest([UpgradeCommand], argv, { cwd: root, process });
      expect(result.exitCode, argv.join(" ")).toBe(2);
      expect(result.stderr, argv.join(" ")).toContain(says);
    }
    for (const [path, text] of Object.entries(CONSUMER_FILES)) expect(read(path)).toBe(text);
  });

  it("says an app already on the target is up to date", async () => {
    const first = await runCommandForTest([UpgradeCommand], ["upgrade", "--to", "0.37.0"], {
      cwd: root,
      process: processes(),
    });
    expect(first.exitCode).toBe(0);
    const again = await runCommandForTest([UpgradeCommand], ["upgrade"], {
      cwd: root,
      process: processes(),
    });
    expect(again.exitCode).toBe(0);
    expect(again.stdout).toContain("already on 0.37.0");
  });

  it("lists every codemod with its release under --list", async () => {
    const result = await runCommandForTest([UpgradeCommand], ["upgrade", "--list", "--json"], {
      cwd: root,
    });
    expect(result.exitCode).toBe(0);
    expect((result.json as { data: unknown }).data).toEqual([
      { version: TEST_CODEMOD.version, id: TEST_CODEMOD.id, title: TEST_CODEMOD.title },
    ]);
  });
});
