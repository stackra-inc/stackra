/**
 * Stackra file contract:
 * Purpose: unit tests of `engineDoctorResults` and `otherEngines`: a missing engine is a warning with the fetch
 *          command (`stackra dev` fetches it), a delivered one is ok, a partial download says it resumes, an app pin of
 *          another version fails naming both, the deprecated key warns, other engines on the machine are named as a
 *          warning that never fails the run, the daemon port held by another program is named, and no row uses the
 *          engine's product name in its user-facing text.
 * Boundary: test only; temporary folders stand in for the cache, `PATH` and mise's installs; the daemon probe is
 *           injected; nothing is run.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); amendment 2026-12-04 loop 1, step 5 (V6, R16) and step 8.
 */
import { createHash } from "node:crypto";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { doctorGroup } from "#node/doctor/functions/doctor-group.function";
import { ENGINE_CACHE_FILES } from "#node/engine/constants/engine-cache-files.constant";
import { engineDoctorResults } from "#node/engine/functions/engine-doctor-results.function";
import { otherEngines } from "#node/engine/functions/other-engines.function";
import type { EngineOptions } from "#node/engine/types/engine-options.type";

const SHA = "c".repeat(64);
let work: string;
let options: EngineOptions;

beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), "stackra-engine-doctor-"));
  options = {
    env: { STACKRA_ENGINE_CACHE: join(work, "cache"), PATH: "" },
    home: work,
    platform: "darwin",
    arch: "arm64",
    version: "1.58.10",
    checksums: { "1.58.10": { darwin_arm64: SHA } },
  };
  writeFileSync(join(work, "package.json"), JSON.stringify({ stackra: { engine: "1.58.10" } }));
});

afterEach(() => {
  rmSync(work, { recursive: true, force: true });
});

/** An executable file at `path`. */
function tool(path: string): string {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, "#!/bin/sh\n");
  chmodSync(path, 0o755);
  return path;
}

const none = { others: () => [], holder: () => undefined };

describe("engineDoctorResults", () => {
  it("warns that the engine is not downloaded yet, with the fetch command, and never fails for it", () => {
    const rows = engineDoctorResults(work, options, none);
    expect(rows[0]).toMatchObject({
      name: "engine (pinned 1.58.10)",
      status: "warn",
      fix: "stackra engine fetch (before working offline)",
    });
    expect(rows[0]?.detail).toMatch(/not downloaded yet.*stackra dev downloads it/);
    mkdirSync(join(work, "cache", "1.58.10"), { recursive: true });
    writeFileSync(join(work, "cache", "1.58.10", ENGINE_CACHE_FILES.partial), "12345");
    expect(engineDoctorResults(work, options, none)[0]?.detail).toMatch(/stopped after 5 bytes/);
  });

  it("reports a delivered engine as ok", () => {
    const dir = join(work, "cache", "1.58.10");
    tool(join(dir, ENGINE_CACHE_FILES.binary));
    writeFileSync(
      join(dir, ENGINE_CACHE_FILES.record),
      JSON.stringify({
        version: "1.58.10",
        target: "darwin_arm64",
        sha256: SHA,
        binarySha256: createHash("sha256").update("#!/bin/sh\n").digest("hex"),
      }),
    );
    const rows = engineDoctorResults(work, options, none);
    expect(rows[0]).toMatchObject({ status: "ok" });
    // The rows sit under the doctor's headings by name: the engine under Tools, the pin under Repo.
    expect(rows.map((row) => doctorGroup(row.name))).toEqual(["Tools", "Repo", "Machine"]);
  });

  it("fails an app pinned to another version and warns on the deprecated key", () => {
    writeFileSync(join(work, "package.json"), JSON.stringify({ stackra: { encore: "1.58.8" } }));
    const pin = engineDoctorResults(work, options, none).find(
      (row) => row.name === "engine pin in package.json",
    );
    expect(pin).toMatchObject({ status: "fail" });
    expect(pin?.detail).toMatch(/1\.58\.10.*1\.58\.8/);
    writeFileSync(join(work, "package.json"), JSON.stringify({ stackra: { encore: "1.58.10" } }));
    expect(
      engineDoctorResults(work, options, none).find(
        (row) => row.name === "engine pin in package.json",
      ),
    ).toMatchObject({ status: "warn", fix: 'rename "stackra.encore" to "stackra.engine"' });
  });

  it("names other engines and the daemon port's holder as warnings, without the product name", () => {
    const rows = engineDoctorResults(work, options, {
      others: () => ["/opt/homebrew/bin/encore"],
      holder: () => "/opt/homebrew/Cellar/x/bin/encore",
    });
    expect(rows.find((row) => row.name === "other engines on this machine")).toMatchObject({
      status: "warn",
    });
    expect(rows.find((row) => row.name === "engine daemon port 9500")?.detail).toMatch(
      /held by \/opt\/homebrew\/Cellar\/x\/bin\/encore, not by Stackra's engine/,
    );
    expect(rows.some((row) => row.status === "fail")).toBe(false);
    for (const row of rows) {
      // Paths may hold the program's file name; the words around them say "the engine".
      const words = `${row.name} ${row.fix ?? ""} ${(row.detail ?? "").replaceAll(/\/\S+/g, "")}`;
      expect(words).not.toMatch(/encore/i);
    }
  });
});

describe("otherEngines", () => {
  it("finds engines on PATH, in the vendor's folder and in mise, once each, leaving out the delivered one", () => {
    const onPath = tool(join(work, "bin1", "encore"));
    const vendor = tool(join(work, ".encore", "bin", "encore"));
    const mise = tool(
      join(work, "mise", "installs", "aqua-encoredev-encore", "1.58.8", "bin", "encore"),
    );
    // A link to the vendor's binary on PATH counts once.
    mkdirSync(join(work, "bin2"));
    symlinkSync(vendor, join(work, "bin2", "encore"));
    const delivered = tool(join(work, "cache", "bin", "encore"));
    const found = otherEngines(
      {
        PATH: [join(work, "bin1"), join(work, "bin2"), join(work, "cache", "bin")].join(":"),
        MISE_DATA_DIR: join(work, "mise"),
      },
      work,
      delivered,
    ).filter((path) => path.startsWith(work));
    expect(found).toEqual([onPath, join(work, "bin2", "encore"), mise]);
  });
});
