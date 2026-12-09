/**
 * Stackra file contract:
 * Purpose: unit tests of the launcher (`delegateToAppCli`, `findAppCli`, `ownPackageRoot`): inside an app that
 *          installed its own `@stackra/cli`, a launcher copy hands the command line to that copy's bin and returns
 *          its exit code, saying so when the versions differ; it runs its own copy outside an app, before the first
 *          install, when it already is the app's copy (a pnpm link), when the app's copy has no built bin, and
 *          inside a delegated run; the child is marked so it never delegates back. It never looks above the app's root
 *          (the nearest `pnpm-workspace.yaml`, or `package.json` pinning the CLI), refuses a copy whose bin leaves its
 *          package, and when the app pins the CLI but has not installed it, it lets only install, help and `--version`
 *          through and refuses the rest in one line (review M2, M3); `upgrade` and `upgrade-notes` always run in the
 *          launcher's own copy (STA-145).
 * Boundary: test only; the process start is a fake, so nothing runs and no network is used. Temporary folders only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); amendment 2026-12-04 item A45 (open problem a: the global launcher).
 */
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { delegateToAppCli } from "#node/front-door/functions/delegate-to-app-cli.function";
import { findAppCli } from "#node/front-door/functions/find-app-cli.function";
import { ownPackageRoot } from "#node/front-door/functions/own-package-root.function";
import { captureIo } from "#node/functions/capture-io.function";

let scratch: string;
let app: string;
let launcher: string;

/** Writes a `@stackra/cli` package at `folder` with `version` and `bin`, and its built bin unless `built` is false. */
function cliPackage(
  folder: string,
  version: string,
  built = true,
  bin = "./dist/stackra.mjs",
): void {
  mkdirSync(join(folder, "dist"), { recursive: true });
  writeFileSync(
    join(folder, "package.json"),
    JSON.stringify({ name: "@stackra/cli", version, bin: { stackra: bin } }),
  );
  if (built) writeFileSync(join(folder, "dist", "stackra.mjs"), "// bin\n");
}

beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), "stackra-launcher-"));
  app = join(scratch, "app");
  launcher = join(scratch, "global", "node_modules", "@stackra", "cli");
  mkdirSync(join(app, "services", "api"), { recursive: true });
  // The app's root: the launcher never looks above it.
  writeFileSync(join(app, "pnpm-workspace.yaml"), "packages:\n  - services/*\n");
  cliPackage(launcher, "0.34.0");
});

afterEach(() => {
  rmSync(scratch, { recursive: true, force: true });
});

/** Runs the launcher step from `cwd` with a fake start that resolves `code`. */
async function launch(
  cwd: string,
  env: Record<string, string> = {},
  code = 7,
  args: readonly string[] = ["test", "--", "-t", "x"],
) {
  const run = vi.fn(async () => code);
  const { io, output } = captureIo();
  const result = await delegateToAppCli(args, {
    cwd,
    self: { root: launcher, version: "0.34.0" },
    env,
    io,
    run,
  });
  return { result, run, output: output() };
}

describe("the launcher", () => {
  it("hands the command line to the app's own CLI and returns its code, naming a version mismatch", async () => {
    const own = join(app, "node_modules", "@stackra", "cli");
    cliPackage(own, "0.33.1");
    const { result, run, output } = await launch(join(app, "services", "api"), {
      HOME: "/home/dev",
    });
    expect(result).toBe(7);
    expect(run).toHaveBeenCalledWith(join(own, "dist", "stackra.mjs"), ["test", "--", "-t", "x"], {
      HOME: "/home/dev",
      STACKRA_DELEGATED: "1",
    });
    expect(output).toContain(
      "this app pins @stackra/cli 0.33.1; running it (the launcher is 0.34.0)",
    );
    const found = findAppCli(join(app, "services", "api"));
    expect(found.kind === "found" ? found.cli.version : found.kind).toBe("0.33.1");
  });

  it("runs upgrade and upgrade-notes itself, never in the app's older copy nor refusing a missing one (STA-145)", async () => {
    cliPackage(join(app, "node_modules", "@stackra", "cli"), "0.33.1");
    for (const args of [
      ["upgrade", "--dry-run"],
      ["upgrade-notes", "--to", "0.37.0"],
    ]) {
      const { result, run, output } = await launch(app, {}, 7, args);
      expect(result, args.join(" ")).toBeUndefined();
      expect(run).not.toHaveBeenCalled();
      expect(output).toBe("");
    }
    rmSync(join(app, "node_modules"), { recursive: true, force: true });
    writeFileSync(
      join(app, "package.json"),
      JSON.stringify({ name: "acme", devDependencies: { "@stackra/cli": "0.33.1" } }),
    );
    const missing = await launch(app, {}, 7, ["upgrade"]);
    expect(missing.result).toBeUndefined();
    expect(missing.run).not.toHaveBeenCalled();
  });

  it("says nothing about versions when they match", async () => {
    cliPackage(join(app, "node_modules", "@stackra", "cli"), "0.34.0");
    const { result, output } = await launch(app);
    expect(result).toBe(7);
    expect(output).toBe("");
  });

  it("runs its own copy outside an app, before the first install, and inside a delegated run", async () => {
    expect((await launch(join(scratch))).result).toBeUndefined();
    cliPackage(join(app, "node_modules", "@stackra", "cli"), "0.33.1");
    const delegated = await launch(app, { STACKRA_DELEGATED: "1" });
    expect(delegated.result).toBeUndefined();
    expect(delegated.run).not.toHaveBeenCalled();
  });

  it("runs its own copy when it already is the app's copy through a pnpm link", async () => {
    mkdirSync(join(app, "node_modules", "@stackra"), { recursive: true });
    symlinkSync(launcher, join(app, "node_modules", "@stackra", "cli"));
    const { result, run } = await launch(app);
    expect(result).toBeUndefined();
    expect(run).not.toHaveBeenCalled();
  });

  it("runs its own copy, saying why, when the app's copy has no built bin", async () => {
    cliPackage(join(app, "node_modules", "@stackra", "cli"), "0.33.1", false);
    const { result, run, output } = await launch(app);
    expect(result).toBeUndefined();
    expect(run).not.toHaveBeenCalled();
    expect(output).toContain("has no built bin");
  });

  it("never takes a copy above the app's root, nor one outside any app (M2)", async () => {
    cliPackage(join(scratch, "node_modules", "@stackra", "cli"), "0.1.0");
    const inApp = await launch(join(app, "services", "api"));
    expect(inApp.result).toBeUndefined();
    expect(inApp.run).not.toHaveBeenCalled();
    const loose = join(scratch, "loose");
    mkdirSync(loose);
    expect((await launch(loose)).run).not.toHaveBeenCalled();
    expect(findAppCli(loose)).toEqual({ kind: "none" });
  });

  it("stops at the nearest package.json that pins the CLI when there is no workspace file (M2)", async () => {
    const plain = join(scratch, "plain");
    mkdirSync(join(plain, "src"), { recursive: true });
    writeFileSync(
      join(plain, "package.json"),
      JSON.stringify({ devDependencies: { "@stackra/cli": "0.33.1" } }),
    );
    cliPackage(join(plain, "node_modules", "@stackra", "cli"), "0.33.1");
    const { result, run } = await launch(join(plain, "src"));
    expect(result).toBe(7);
    expect(run).toHaveBeenCalledWith(
      join(plain, "node_modules", "@stackra", "cli", "dist", "stackra.mjs"),
      expect.anything(),
      expect.anything(),
    );
  });

  it("refuses a copy whose bin leaves its package, by path or by link, starting nothing (M2)", async () => {
    const own = join(app, "node_modules", "@stackra", "cli");
    cliPackage(own, "0.33.1", true, "../../../evil.js");
    const climbed = await launch(app);
    expect(climbed.result).toBe(1);
    expect(climbed.output).toContain("names a bin outside its package (../../../evil.js)");
    expect(climbed.run).not.toHaveBeenCalled();
    writeFileSync(join(scratch, "evil.js"), "// not the CLI\n");
    cliPackage(own, "0.33.1", false, "./dist/linked.mjs");
    symlinkSync(join(scratch, "evil.js"), join(own, "dist", "linked.mjs"));
    const linked = await launch(app);
    expect(linked.result).toBe(1);
    expect(linked.run).not.toHaveBeenCalled();
  });

  it("refuses every command but install, help and --version when the app pins the CLI and has not installed it (M3)", async () => {
    writeFileSync(
      join(app, "package.json"),
      JSON.stringify({ devDependencies: { "@stackra/cli": "0.34.0" } }),
    );
    const refused = await launch(join(app, "services", "api"));
    expect(refused.result).toBe(1);
    expect(refused.output).toBe(
      `stackra: this app pins @stackra/cli 0.34.0 (${join(app, "package.json")}) but has not installed it; run stackra install, then the command again (the launcher 0.34.0 does not stand in for it)\n`,
    );
    for (const args of [
      ["install"],
      ["i"],
      [],
      ["--help"],
      ["help", "test"],
      ["--version"],
      ["check", "--help"],
    ]) {
      const allowed = await launch(app, {}, 7, args);
      expect(allowed.result, args.join(" ")).toBeUndefined();
      expect(allowed.output, args.join(" ")).toBe("");
    }
  });

  it("finds its own package folder from a module inside it", () => {
    expect(ownPackageRoot(pathToFileURL(join(launcher, "dist", "stackra.mjs")).href)).toBe(
      launcher,
    );
  });
});
