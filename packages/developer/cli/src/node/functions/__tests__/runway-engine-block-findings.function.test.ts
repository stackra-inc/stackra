/**
 * Stackra file contract:
 * Purpose: unit tests of the removed `providers.encore` block in the CLI (plan item V13, owner ruling of 2026-12-04:
 *          removed in 0.34.0, no grace period): `hasRunwayEngineBlock` finds the block empty or filled and nothing
 *          else; `runwayEngineBlockFindings` and `stackra validate` (its config phase) refuse such a runway with gen's
 *          own code and text and exit non-zero, and pass a runway without it; the `stackra dev` pre-flight
 *          (`doctorChecks` quick, `devReady`) stops on the block with the same text and adds no row without it. No
 *          line printed for a runway without the block names the key.
 * Boundary: test only; writes small repositories under the system temporary folder; `PATH` points at an empty folder
 *           while the pre-flight runs, so no status command starts and nothing is installed or changed.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); plan item V13; ADR 0296 (the root runway).
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { RUNWAY_ENGINE_BLOCK_REMOVED } from "@stackra/gen";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { VALIDATE_COMMAND } from "#node/constants/validate-command.constant";
import { devReady } from "#node/doctor/functions/dev-ready.function";
import { doctorChecks } from "#node/doctor/functions/doctor-checks.function";
import { readDoctorWorkspace } from "#node/doctor/functions/read-doctor-workspace.function";
import { captureIo } from "#node/functions/capture-io.function";
import { hasRunwayEngineBlock } from "#node/functions/has-runway-engine-block.function";
import { runwayEngineBlockFindings } from "#node/functions/runway-engine-block-findings.function";
import type { CliContext } from "#node/types/cli-context.type";

/** A root runway without the removed block; `environments.dev.encore` is another key, which must not count. */
const RUNWAY =
  "version: 3\nproviders:\n  npm:\n    registry: x\nenvironments:\n  dev:\n    encore:\n      app: x\n";

/** The removed block, filled and empty, put back under `providers`. */
const BLOCKED = [
  RUNWAY.replace("  npm:\n", "  encore:\n    app: figentra-commerce\n  npm:\n"),
  RUNWAY.replace("  npm:\n", "  encore:\n  npm:\n"),
];

let root: string;
let empty: string;
let savedPath: string | undefined;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-engine-block-"));
  empty = mkdtempSync(join(tmpdir(), "stackra-engine-block-path-"));
  writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - services/*\n");
  writeFileSync(join(root, ".gitignore"), ".stackra/*\nnode_modules\n");
  savedPath = process.env["PATH"];
});

afterEach(() => {
  if (savedPath === undefined) delete process.env["PATH"];
  else process.env["PATH"] = savedPath;
  rmSync(root, { recursive: true, force: true });
  rmSync(empty, { recursive: true, force: true });
});

/** `stackra validate --only config --format json` in the temporary repository: its exit code and findings. */
async function validate(): Promise<{
  readonly code: number;
  readonly findings: { rule: string; path: string; message: string }[];
}> {
  const { io, output } = captureIo();
  const context: CliContext = {
    cwd: root,
    io,
    values: { only: "config", format: "json" },
    positionals: [],
    rest: [],
    cli: async () => 0,
  };
  const code = await VALIDATE_COMMAND.run(context);
  return {
    code,
    findings: JSON.parse(output()) as { rule: string; path: string; message: string }[],
  };
}

describe("hasRunwayEngineBlock", () => {
  it("finds the block empty or filled, and nothing else", () => {
    expect(hasRunwayEngineBlock({ providers: { encore: { app: "x" } } })).toBe(true);
    expect(hasRunwayEngineBlock({ providers: { encore: null } })).toBe(true);
    expect(
      hasRunwayEngineBlock({ providers: { npm: {} }, environments: { dev: { encore: {} } } }),
    ).toBe(false);
    expect(hasRunwayEngineBlock(undefined)).toBe(false);
    expect(hasRunwayEngineBlock({ providers: null })).toBe(false);
  });
});

describe("runwayEngineBlockFindings and stackra validate", () => {
  it("pass a runway without the block, and name no key", async () => {
    writeFileSync(join(root, "runway.yaml"), RUNWAY);
    expect(runwayEngineBlockFindings(root)).toEqual([]);
    const { code, findings } = await validate();
    expect(findings).toEqual([]);
    expect(code).toBe(0);
  });

  it("refuse the block, empty or filled, with gen's code and text, and exit non-zero", async () => {
    for (const runway of BLOCKED) {
      writeFileSync(join(root, "runway.yaml"), runway);
      const { code: rule, message, fix } = RUNWAY_ENGINE_BLOCK_REMOVED;
      expect(runwayEngineBlockFindings(root)).toEqual([
        { rule: "runway-engine-block", dir: "", text: `runway.yaml: ${rule}: ${message}; ${fix}` },
      ]);
      const { code, findings } = await validate();
      expect(code).toBe(1);
      expect(findings).toEqual([
        expect.objectContaining({
          rule: "runway-engine-block",
          path: "runway.yaml",
          message: `${rule}: ${message}; ${fix}`,
        }),
      ]);
    }
  });
});

describe("the stackra dev pre-flight", () => {
  it("adds no row for a runway without the block", async () => {
    writeFileSync(join(root, "runway.yaml"), RUNWAY);
    process.env["PATH"] = empty;
    const results = await doctorChecks(root, readDoctorWorkspace(root, root), { quick: true });
    expect(results.map((result) => result.name)).not.toContain("root runway current");
    expect(JSON.stringify(results)).not.toContain("providers.encore");
    const { io, output } = captureIo();
    await devReady(root, io);
    expect(output()).not.toContain("providers.encore");
  });

  it("stops on the block, empty or filled, with gen's code and text", async () => {
    for (const runway of BLOCKED) {
      writeFileSync(join(root, "runway.yaml"), runway);
      process.env["PATH"] = empty;
      const results = await doctorChecks(root, readDoctorWorkspace(root, root), { quick: true });
      expect(results).toContainEqual({
        name: "root runway current",
        status: "fail",
        detail: `${RUNWAY_ENGINE_BLOCK_REMOVED.code}: ${RUNWAY_ENGINE_BLOCK_REMOVED.message}`,
        fix: RUNWAY_ENGINE_BLOCK_REMOVED.fix,
      });
      const { io, output } = captureIo();
      expect(await devReady(root, io)).toBe(false);
      expect(output()).toContain(RUNWAY_ENGINE_BLOCK_REMOVED.code);
    }
  });
});
