/**
 * Stackra file contract:
 * Purpose: unit tests of `inspectionSetup`: a set `DATABASE_URL` (or a non-dev environment) passes through untouched;
 *          in local dev with nothing set it asks the delivered engine's `db conn-uri` (here the
 *          `STACKRA_ENGINE_BINARY` override, with telemetry off) for the database gen declared and hands the answer on
 *          in the environment; with no engine delivered it refuses and starts nothing, so no program on PATH ever
 *          runs (STA-3270); a folder that is not a member, a member with no generated database and a machine with no
 *          local database running are refused with the fix, and no refusal names the engine.
 * Boundary: test only; each case builds a throwaway member folder, and the process runner is a fake.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0282 (decision 5); STA-2906; STA-3270 (one engine path).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { CommandIo } from "@stackra/console";
import { ENCORE_SERVICES_DIR } from "@stackra/gen";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { ENGINE_ENV } from "#node/engine/constants/engine-env.constant";
import { EngineUnavailableError } from "#node/engine/errors/engine-unavailable.error";
import { inspectionSetup } from "#node/functions/inspection-setup.function";

const folders: string[] = [];

/** The engine binary the tests name through `STACKRA_ENGINE_BINARY`; it is never started (the runner is a fake). */
const ENGINE = "/opt/stackra/engine/bin/engine";

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

/** A throwaway folder, removed after the test. */
function tempFolder(): string {
  const root = mkdtempSync(join(tmpdir(), "stackra-cli-inspect-"));
  folders.push(root);
  return root;
}

/** A workspace with `services/notes`, which declares the generated database `database` when given. */
function workspace(database?: string): string {
  const root = tempFolder();
  const member = join(root, "services", "notes");
  mkdirSync(join(member, ENCORE_SERVICES_DIR, "notes"), { recursive: true });
  writeFileSync(join(member, "package.json"), '{"name":"notes"}');
  if (database !== undefined)
    writeFileSync(
      join(member, ENCORE_SERVICES_DIR, "notes", "database.ts"),
      `export const database = new SQLDatabase("${database}", {\n  migrations: { path: "./migrations" },\n});\n`,
    );
  return root;
}

/** An io in `cwd` whose process answers the engine with `code` and `output`. */
function ioAt(cwd: string, code = 0, output = "") {
  const run = vi.fn(async () => ({ code, output }));
  return { io: { cwd, process: { run } } as unknown as CommandIo, run };
}

describe("inspectionSetup", () => {
  it("passes a set DATABASE_URL through without asking the engine", async () => {
    const root = workspace("notes");
    const { io, run } = ioAt(root);
    const env = { DATABASE_URL: "postgres://localhost/notes" };
    expect(await inspectionSetup(io, "services/notes", env)).toEqual({
      cwd: join(root, "services", "notes"),
      env,
    });
    expect(run).not.toHaveBeenCalled();
  });

  it("leaves a non-dev environment to the inspection, which refuses it", async () => {
    const { io, run } = ioAt(workspace("notes"));
    const env = { STACKRA_ENVIRONMENT: "production" };
    expect((await inspectionSetup(io, "services/notes", env)).env).toBe(env);
    expect(run).not.toHaveBeenCalled();
  });

  it("asks the delivered engine for the local database gen declared, in the member's folder", async () => {
    const root = workspace("notes");
    const { io, run } = ioAt(
      root,
      0,
      "postgresql://app:local@127.0.0.1:9500/notes?sslmode=disable\n",
    );
    const { env } = await inspectionSetup(io, "services/notes", {
      HOME: "/home/dev",
      STACKRA_ENGINE_BINARY: ENGINE,
    });
    expect(env).toEqual({
      HOME: "/home/dev",
      STACKRA_ENGINE_BINARY: ENGINE,
      DATABASE_URL: "postgresql://app:local@127.0.0.1:9500/notes?sslmode=disable",
    });
    expect(run).toHaveBeenCalledWith(ENGINE, ["db", "conn-uri", "notes"], {
      cwd: join(root, "services", "notes"),
      env: ENGINE_ENV,
      check: false,
    });
  });

  it("refuses with no engine delivered and starts nothing, never a program on PATH", async () => {
    const { io, run } = ioAt(workspace("notes"));
    await expect(
      inspectionSetup(io, "services/notes", {
        STACKRA_ENGINE_CACHE: tempFolder(),
        PATH: "/usr/bin",
      }),
    ).rejects.toBeInstanceOf(EngineUnavailableError);
    expect(run).not.toHaveBeenCalled();
  });

  it("refuses a folder that is not a member", async () => {
    const { io } = ioAt(workspace("notes"));
    await expect(inspectionSetup(io, "services/none", {})).rejects.toThrow(
      "services/none is not a member folder",
    );
  });

  it("refuses a member with no generated database, naming the fix and not the engine", async () => {
    const { io } = ioAt(workspace());
    const refusal = inspectionSetup(io, "services/notes", { STACKRA_ENGINE_BINARY: ENGINE });
    await expect(refusal).rejects.toThrow("services/notes declares no database yet");
    await expect(refusal).rejects.not.toThrow(/encore/iu);
  });

  it("refuses when no local database is running, without naming the engine", async () => {
    const { io } = ioAt(workspace("notes"), 1, "error: app not running\n");
    const refusal = inspectionSetup(io, "services/notes", { STACKRA_ENGINE_BINARY: ENGINE });
    await expect(refusal).rejects.toThrow("no local notes database is running to read");
    await expect(refusal).rejects.not.toThrow(/encore/iu);
  });
});
