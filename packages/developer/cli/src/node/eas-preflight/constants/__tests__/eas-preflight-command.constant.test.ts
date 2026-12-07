/**
 * Stackra file contract:
 * Purpose: unit tests of `EAS_PREFLIGHT_COMMAND`'s usage errors: no step, an unknown step, and `record` without a known
 *          `--platform` each throw a `CliUsageError` (exit 2) whose text names the `stackra eas-preflight` usage and
 *          not the old `pnpm eas:preflight` one, before git runs (F-12 of the 0.34.0 CLI test matrix).
 * Boundary: test only; runs in an empty temporary folder, which the usage checks never reach past, so git never runs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-1577; STA-3462.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { EAS_PREFLIGHT_COMMAND } from "#node/eas-preflight/constants/eas-preflight-command.constant";
import { CliUsageError } from "#node/errors/cli-usage.error";
import { captureIo } from "#node/functions/capture-io.function";
import type { CliContext } from "#node/types/cli-context.type";

let folder: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "stackra-eas-preflight-"));
});

afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

/** Runs the command with `positionals` and `values` in the empty folder. */
const run = (positionals: readonly string[], values: CliContext["values"] = {}) =>
  EAS_PREFLIGHT_COMMAND.run({
    cwd: folder,
    io: captureIo().io,
    values,
    positionals,
    rest: [],
    cli: async () => 0,
  });

describe("EAS_PREFLIGHT_COMMAND", () => {
  it("names the stackra usage, not the old pnpm script", () => {
    expect(EAS_PREFLIGHT_COMMAND.usage).toMatch(/^stackra eas-preflight check /);
    expect(EAS_PREFLIGHT_COMMAND.usage).not.toContain("pnpm eas:preflight");
  });

  it("refuses no step and an unknown step as usage errors (F-12)", async () => {
    await expect(run([])).rejects.toThrow(CliUsageError);
    await expect(run(["verify"])).rejects.toThrow(
      /name the step: check or record \(usage: stackra eas-preflight check/,
    );
  });

  it("refuses record without a known --platform as a usage error (F-12)", async () => {
    await expect(run(["record"], { "build-id": "b1" })).rejects.toThrow(
      "record needs --platform ios|android",
    );
    await expect(run(["record"], { platform: "web", "build-id": "b1" })).rejects.toThrow(
      CliUsageError,
    );
  });
});
