/**
 * Stackra file contract:
 * Purpose: unit tests of `GEN_COMMAND`: one run in a member, one per `stackra.config.ts` member at the workspace root
 *          (continuing past a failure), `--check` and `--backend` passed on, an unknown backend refused; the manifest
 *          pass before the full pass, `--manifests` alone, and the rounds (the refused members and the client
 *          consumers, until a round writes nothing) that print only the last round's refusals; every member's
 *          warnings, a passing member's too, and the `N warning(s) in M member(s)` line; a root runway with the
 *          removed engine block refused once before any member runs (V13); the app's CI workflow written from the
 *          root runway, and a hand edit of it failing `--check` with the `stale:` line the gen phase reads (STA-3278).
 * Boundary: test only; `runGen` is replaced by a fake, so no TypeScript host opens.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (decisions 10 and 22).
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { GEN_COMMAND } from "#node/constants/gen-command.constant";
import { CliUsageError } from "#node/errors/cli-usage.error";
import { captureIo } from "#node/functions/capture-io.function";
import { runGen } from "#node/functions/run-gen.function";
import type { CliContext } from "#node/types/cli-context.type";

vi.mock("#node/functions/run-gen.function", () => ({ runGen: vi.fn() }));

const gen = vi.mocked(runGen);

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-cli-"));
  gen.mockReset().mockResolvedValue(true);
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

const context = (values: CliContext["values"] = {}, io = captureIo().io): CliContext => ({
  cwd: root,
  io,
  values,
  positionals: [],
  rest: [],
  cli: async () => 0,
});

const member = (path: string, config: boolean) => {
  mkdirSync(join(root, path, "node_modules"), { recursive: true });
  writeFileSync(join(root, path, "package.json"), "{}");
  if (config)
    writeFileSync(join(root, path, "stackra.config.ts"), "export default definePackage({});\n");
};

describe("GEN_COMMAND", () => {
  it("is `stackra gen` with --check, --backend and --manifests", () => {
    expect(GEN_COMMAND.name).toBe("gen");
    expect(Object.keys(GEN_COMMAND.options ?? {})).toEqual(["check", "backend", "manifests"]);
  });

  it("generates the member in the working directory: its manifest, then everything", async () => {
    expect(await GEN_COMMAND.run(context({ backend: "ts6" }))).toBe(0);
    expect(gen.mock.calls.map(([path, options]) => [path, options])).toEqual([
      [root, { check: false, base: root, backend: "ts6", pass: "manifests" }],
      [root, { check: false, base: root, backend: "ts6" }],
    ]);
  });

  it("runs the manifest pass alone with --manifests, and refuses it with --check", async () => {
    expect(await GEN_COMMAND.run(context({ manifests: true }))).toBe(0);
    expect(gen.mock.calls.map(([, options]) => options.pass)).toEqual(["manifests"]);
    await expect(GEN_COMMAND.run(context({ manifests: true, check: true }))).rejects.toThrow(
      CliUsageError,
    );
  });

  it("skips a workspace member that a filtered install left out", async () => {
    writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - apps/*\n");
    member("apps/web", true);
    mkdirSync(join(root, "apps/playground"), { recursive: true });
    writeFileSync(join(root, "apps/playground/package.json"), "{}");
    writeFileSync(join(root, "apps/playground/stackra.config.ts"), "export default {};\n");
    const { io, output } = captureIo();
    expect(await GEN_COMMAND.run(context({}, io))).toBe(0);
    expect(new Set(gen.mock.calls.map(([path]) => path))).toEqual(
      new Set([join(root, "apps/web")]),
    );
    expect(output()).toContain("gen: skipped apps/playground: not installed\n");
  });

  it("reruns the refused members and the client consumers until a round writes nothing", async () => {
    writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - services/*\n");
    member("services/catalogue", true);
    member("services/channels", true);
    member("services/stock", true);
    mkdirSync(join(root, "services/channels/.stackra/gen/clients"), { recursive: true });
    const [catalogue, channels, stock] = ["catalogue", "channels", "stock"].map((name) =>
      join(root, "services", name),
    );
    // Round 1: stock is refused but writes its manifest; round 2 writes nothing, so the run stops there.
    let stockRuns = 0;
    gen.mockImplementation(async (path, options, io) => {
      if (options.pass === "manifests" || path !== stock) return true;
      stockRuns += 1;
      if (stockRuns === 1) io.out("wrote services/stock/stackra.manifest.json\n");
      io.err(`stock refusal ${stockRuns}\n`);
      return false;
    });
    const { io, output } = captureIo();
    expect(await GEN_COMMAND.run(context({}, io))).toBe(1);
    expect(gen.mock.calls.map(([path, options]) => [path, options.pass])).toEqual([
      [catalogue, "manifests"],
      [channels, "manifests"],
      [stock, "manifests"],
      [catalogue, undefined],
      [channels, undefined],
      [stock, undefined],
      [channels, undefined],
      [stock, undefined],
    ]);
    expect(output()).toBe("wrote services/stock/stackra.manifest.json\nstock refusal 2\n");
  });

  it("gives a refused member that still wrote files another round", async () => {
    writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - services/*\n");
    member("services/sales", true);
    const sales = join(root, "services/sales");
    // Round 1: refused but its manifest is written; round 2: clean.
    let runs = 0;
    gen.mockImplementation(async (_path, options, io) => {
      if (options.pass === "manifests") return true;
      runs += 1;
      if (runs > 1) return true;
      io.out("wrote services/sales/stackra.manifest.json\n");
      io.err("sales refusal\n");
      return false;
    });
    const { io, output } = captureIo();
    expect(await GEN_COMMAND.run(context({}, io))).toBe(0);
    expect(gen.mock.calls.filter(([path]) => path === sales)).toHaveLength(3);
    expect(output()).toBe("wrote services/sales/stackra.manifest.json\n");
  });

  it("prints a passing member's warnings and the warning count, and still exits 0", async () => {
    writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - packages/*\n");
    member("packages/billing", true);
    member("packages/clean", true);
    gen.mockImplementation(async (path, _options, io) => {
      if (path.endsWith("billing"))
        io.err("warning: packages/billing/src/a.model.ts:3:1 model_tenancy_missing …\n");
      return true;
    });
    const { io, output } = captureIo();
    expect(await GEN_COMMAND.run(context({ check: true }, io))).toBe(0);
    expect(output()).toBe(
      "warning: packages/billing/src/a.model.ts:3:1 model_tenancy_missing …\n" +
        "gen: 1 warning(s) in 1 member(s)\n" +
        "gen --check: 2 member(s) up to date\n",
    );
  });

  it("prints a failing member's errors and warnings and exits 1", async () => {
    writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - packages/*\n");
    member("packages/billing", true);
    member("packages/orders", true);
    gen.mockImplementation(async (path, _options, io) => {
      io.err(`warning: ${path.slice(root.length + 1)}/w\n`);
      if (!path.endsWith("orders")) return true;
      io.err("packages/orders/e\n");
      return false;
    });
    const { io, output } = captureIo();
    expect(await GEN_COMMAND.run(context({ check: true }, io))).toBe(1);
    expect(output()).toBe(
      "warning: packages/billing/w\n" +
        "warning: packages/orders/w\n" +
        "packages/orders/e\n" +
        "gen: 2 warning(s) in 2 member(s)\n",
    );
  });

  it("refuses a root runway with the removed engine block once, before any member runs (V13)", async () => {
    writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - services/*\n");
    writeFileSync(join(root, "runway.yaml"), "providers:\n  encore:\n    app: x\n");
    member("services/a", true);
    member("services/b", true);
    const { io, output } = captureIo();
    expect(await GEN_COMMAND.run(context({}, io))).toBe(1);
    expect(output().match(/runway_engine_block_removed/g)).toHaveLength(1);
    expect(gen).not.toHaveBeenCalled();
  });

  it("writes the app's CI workflow from the root runway, and --check fails on a hand edit (STA-3278)", async () => {
    writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - services/*\n");
    // A valid ci block that dodges the launch files: no surface, no member with a dev port.
    writeFileSync(join(root, "runway.yaml"), "version: 3\nproject: shop\nci:\n  branch: trunk\n");
    const workflow = join(root, ".github/workflows/ci.yml");
    const first = captureIo();
    expect(await GEN_COMMAND.run(context({}, first.io))).toBe(0);
    expect(first.output()).toContain("gen: wrote .github/workflows/ci.yml\n");
    expect(readFileSync(workflow, "utf8")).toContain('    branches: ["trunk"]\n');

    writeFileSync(workflow, `${readFileSync(workflow, "utf8")}# a hand edit\n`);
    const check = captureIo();
    expect(await GEN_COMMAND.run(context({ check: true }, check.io))).toBe(1);
    expect(check.output()).toContain("stale: .github/workflows/ci.yml\n");

    // The marker removed, the gate kept: the check fails, a write run reports it and leaves the file (review M1).
    writeFileSync(workflow, readFileSync(workflow, "utf8").split("\n").slice(1).join("\n"));
    const gate = captureIo();
    expect(await GEN_COMMAND.run(context({ check: true }, gate.io))).toBe(1);
    expect(gate.output()).toContain("holds a hand-written Quality Gate");
    expect(await GEN_COMMAND.run(context({}, captureIo().io))).toBe(0);
  });

  it("refuses an unknown backend", async () => {
    await expect(GEN_COMMAND.run(context({ backend: "babel" }))).rejects.toThrow(CliUsageError);
    expect(gen).not.toHaveBeenCalled();
  });
});
