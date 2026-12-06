/**
 * Stackra file contract:
 * Purpose: unit tests of `runFileSystemConformance`: the memory disk passes every case, the local disk passes every
 *          case but `fs.content-type` (it stores no media type, as its file contract says), the cases run in their
 *          documented order, a skipped case is left out, and a case that throws is reported as a miss, not a crash.
 * Boundary: test only; the local disk writes under a fresh temporary folder that is removed after each test.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0142 (every driver passes its port's suite); ADR 0542.
 */
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { buildConfig } from "@stackra/config";
import { Clock } from "@stackra/contracts";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { FilesystemConfig } from "#config/filesystem.config";
import type { FileSystem } from "#contracts/ports/file-system.port";
import { MemoryFileSystemDriver } from "#core/drivers/memory-file-system.driver";
import { LocalFileSystemDriver } from "#node/drivers/local-file-system.driver";
import { runFileSystemConformance } from "#testing/functions/run-file-system-conformance.function";

/** The wall clock. */
class SystemClock extends Clock {
  now(): Date {
    return new Date();
  }
}

let root = "";

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "stackra-fs-conformance-"));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("runFileSystemConformance", () => {
  it("passes the memory disk on every case, in the documented order", async () => {
    const results = await runFileSystemConformance(
      () => new MemoryFileSystemDriver(buildConfig(FilesystemConfig), new SystemClock()),
    );
    expect(results.map((result) => result.caseId)).toEqual([
      "fs.write-read",
      "fs.exists-delete",
      "fs.stat",
      "fs.content-type",
      "fs.list",
      "fs.move",
      "fs.stream-large",
    ]);
    expect(results.flatMap((result) => result.mismatches)).toEqual([]);
  });

  it("passes the local disk on every case it documents", async () => {
    const results = await runFileSystemConformance(
      () =>
        new LocalFileSystemDriver(
          buildConfig(FilesystemConfig, { values: { disk: "local", root } }),
        ),
      { skip: ["fs.content-type"] },
    );
    expect(results.map((result) => result.caseId)).not.toContain("fs.content-type");
    expect(results.flatMap((result) => result.mismatches)).toEqual([]);
  });

  it("reports a case that throws as a miss of that case", async () => {
    const broken = {
      write: async () => {
        throw new Error("disk full");
      },
    } as unknown as FileSystem;
    const results = await runFileSystemConformance(() => broken, {
      skip: [
        "fs.exists-delete",
        "fs.stat",
        "fs.content-type",
        "fs.list",
        "fs.move",
        "fs.stream-large",
      ],
    });
    expect(results).toEqual([{ caseId: "fs.write-read", mismatches: ["threw: disk full"] }]);
  });
});
