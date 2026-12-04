/**
 * Stackra file contract:
 * Purpose: unit tests of `engineRun`: an engine process is the delivered binary from the cache with telemetry off,
 *          never a program named `encore` found on `PATH`; an empty cache, or one recorded under another checksum, is
 *          refused with the command that fills it; `STACKRA_ENGINE_BINARY` replaces it.
 * Boundary: test only; writes a fake delivery record and binary in the OS temp directory; runs nothing.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); amendment 2026-12-04 loop 1, step 5 (V6) and step 8.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { ENGINE_CACHE_FILES } from "#node/engine/constants/engine-cache-files.constant";
import { engineRun } from "#node/engine/functions/engine-run.function";
import type { EngineOptions } from "#node/engine/types/engine-options.type";

const SHA = "a".repeat(64);
/** The SHA-256 of an empty file. */
const EMPTY_SHA = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
let work: string;
let options: EngineOptions;

beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), "stackra-engine-run-"));
  options = {
    env: { STACKRA_ENGINE_CACHE: join(work, "cache"), PATH: "/usr/bin" },
    platform: "linux",
    arch: "arm64",
    version: "1.58.10",
    checksums: { "1.58.10": { linux_arm64: SHA } },
  };
});

afterEach(() => {
  rmSync(work, { recursive: true, force: true });
});

/** Writes a delivery as `deliverEngine` leaves it, under `sha256`. */
function deliver(sha256: string): string {
  const dir = join(work, "cache", "1.58.10");
  const binary = join(dir, ENGINE_CACHE_FILES.binary);
  mkdirSync(dirname(binary), { recursive: true });
  writeFileSync(binary, "");
  writeFileSync(
    join(dir, ENGINE_CACHE_FILES.record),
    // The binary is empty here, so its recorded hash is the SHA-256 of no bytes.
    JSON.stringify({ version: "1.58.10", target: "linux_arm64", sha256, binarySha256: EMPTY_SHA }),
  );
  return binary;
}

describe("engineRun", () => {
  it("runs the delivered binary with telemetry off", () => {
    const binary = deliver(SHA);
    expect(engineRun(["run"], "/repo/services/orders", options)).toEqual({
      command: binary,
      args: ["run"],
      cwd: "/repo/services/orders",
      env: { DISABLE_ENCORE_TELEMETRY: "1" },
    });
  });

  it("refuses an empty cache or one delivered under another checksum, naming the fetch command", () => {
    expect(() => engineRun(["run"], "/repo", options)).toThrow(
      /engine 1\.58\.10 is not in the cache.*stackra engine fetch/,
    );
    deliver("b".repeat(64));
    expect(() => engineRun(["run"], "/repo", options)).toThrow(/not in the cache/);
  });

  it("runs STACKRA_ENGINE_BINARY when a developer sets it", () => {
    const run = engineRun(["run"], "/repo", {
      ...options,
      env: { STACKRA_ENGINE_BINARY: "/opt/dev/encore" },
    });
    expect(run.command).toBe("/opt/dev/encore");
    expect(run.env).toEqual({ DISABLE_ENCORE_TELEMETRY: "1" });
    expect(() => engineRun(["run"], "/repo", { env: { STACKRA_ENGINE_BINARY: "encore" } })).toThrow(
      /absolute path/,
    );
  });
});
