/**
 * Stackra file contract:
 * Purpose: unit tests of `engineDatabaseUrl`: it reads the database name from the `database.ts` gen wrote and asks
 *          the delivered engine for `db conn-uri <name> --admin` in the member root; it asks nothing (and runs nothing)
 *          when gen wrote no database, when the engine is not delivered, when no daemon is running, when the daemon
 *          is another engine's, or when no dev session runs the app (a resident daemon alone, review M1); and it
 *          answers nothing when the engine fails or answers something that is not a Postgres address.
 * Boundary: test only; the member is a temp folder, and the engine, the daemon holder and the run are fakes, so no
 *           engine is started and no daemon is touched.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3299; amendment 2026-12-04 loop 1, step 5.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ENCORE_SERVICES_DIR } from "@stackra/gen";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { engineDatabaseUrl } from "#node/engine/functions/engine-database-url.function";
import type { ToolRun } from "#node/types/tool-run.type";

/** The address the fake engine answers. */
const URL = "postgresql://shop:pw@127.0.0.1:9500/shop?sslmode=disable";

let member: string;
let binary: string;

beforeEach(() => {
  member = mkdtempSync(join(tmpdir(), "stackra-engine-db-"));
  // A real file stands in for the delivered engine, so the holder check compares real paths.
  binary = join(member, "engine-bin");
  writeFileSync(binary, "");
});

afterEach(() => {
  rmSync(member, { recursive: true, force: true });
});

/** Writes the generated database declaration of service `shop`, as gen does. */
function withDatabase(name = "shop"): void {
  const folder = join(member, ENCORE_SERVICES_DIR, "shop");
  mkdirSync(folder, { recursive: true });
  writeFileSync(
    join(folder, "database.ts"),
    `export const database = new SQLDatabase(${JSON.stringify(name)}, {\n  migrations: { path: "./migrations" },\n});\n`,
  );
}

/** Fakes whose engine is `binary` and whose daemon is held by `holder`. */
function fakes(holder: string | undefined, answer = { status: 0, stdout: `${URL}\n` }) {
  return {
    engine: vi.fn((args: readonly string[], cwd: string): ToolRun => ({
      command: binary,
      args,
      cwd,
      env: { DISABLE_ENCORE_TELEMETRY: "1" },
    })),
    holder: vi.fn(() => holder),
    session: vi.fn(() => true),
    run: vi.fn(() => answer),
  };
}

describe(engineDatabaseUrl, () => {
  it("asks the delivered engine that holds the daemon for the member's database, as admin", () => {
    withDatabase();
    const deps = fakes(binary);
    expect(engineDatabaseUrl(member, deps)).toBe(URL);
    expect(deps.engine).toHaveBeenCalledWith(["db", "conn-uri", "shop", "--admin"], member);
    expect(deps.run).toHaveBeenCalledTimes(1);
  });

  it("asks nothing when gen wrote no database", () => {
    const deps = fakes(binary);
    expect(engineDatabaseUrl(member, deps)).toBeUndefined();
    expect(deps.engine).not.toHaveBeenCalled();
    expect(deps.holder).not.toHaveBeenCalled();
  });

  it("runs nothing when the engine is not delivered", () => {
    withDatabase();
    const deps = {
      ...fakes(binary),
      engine: vi.fn((): ToolRun => {
        throw new Error("the engine 1.58.10 is not in the cache");
      }),
    };
    expect(engineDatabaseUrl(member, deps)).toBeUndefined();
    expect(deps.run).not.toHaveBeenCalled();
  });

  it("runs nothing when no daemon is running, so none is started", () => {
    withDatabase();
    const deps = fakes(undefined);
    expect(engineDatabaseUrl(member, deps)).toBeUndefined();
    expect(deps.run).not.toHaveBeenCalled();
  });

  it("runs nothing when another engine holds the daemon, so it is never restarted", () => {
    withDatabase();
    const deps = fakes("/opt/homebrew/bin/encore");
    expect(engineDatabaseUrl(member, deps)).toBeUndefined();
    expect(deps.run).not.toHaveBeenCalled();
  });

  it("runs nothing when the daemon is resident but no dev session runs the app", () => {
    withDatabase();
    const deps = { ...fakes(binary), session: vi.fn(() => false) };
    expect(engineDatabaseUrl(member, deps)).toBeUndefined();
    expect(deps.session).toHaveBeenCalledWith(member);
    expect(deps.run).not.toHaveBeenCalled();
  });

  it("answers nothing when the engine fails or answers something other than an address", () => {
    withDatabase();
    expect(engineDatabaseUrl(member, fakes(binary, { status: 1, stdout: "" }))).toBeUndefined();
    expect(
      engineDatabaseUrl(member, fakes(binary, { status: 0, stdout: "database not running\n" })),
    ).toBeUndefined();
  });
});
