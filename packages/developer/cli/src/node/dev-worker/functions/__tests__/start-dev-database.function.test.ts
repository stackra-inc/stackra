/**
 * Stackra file contract:
 * Purpose: unit tests of `startDevDatabase`: the developer's `DATABASE_URL` is used as it is, with nothing started and
 *          nothing to stop; without one and without `pglite-server` installed, the run is refused with a usage error
 *          naming both fixes and never the environment.
 * Boundary: test only; the refusal case spawns a program that is not installed in a temporary folder, so nothing runs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 3); STA-3294 (Q10).
 */
import { afterEach, describe, expect, it } from "@stackra/testing";

import { startDevDatabase } from "#node/dev-worker/functions/start-dev-database.function";
import { CliUsageError } from "#node/errors/cli-usage.error";

import { makeWorkerWorkspace, type WorkerWorkspace } from "./fixtures/dev-worker-workspace.fixture";

let workspace: WorkerWorkspace | undefined;

afterEach(() => {
  workspace?.dispose();
  workspace = undefined;
});

describe("startDevDatabase", () => {
  it("uses the developer's DATABASE_URL and starts nothing", async () => {
    workspace = makeWorkerWorkspace();
    const url = "postgresql://dev:dev@127.0.0.1:5432/example";
    const database = await startDevDatabase({
      root: workspace.root,
      memberRoot: workspace.member,
      member: "example",
      env: { DATABASE_URL: url },
    });
    expect(database.url).toBe(url);
    expect(database.source).toBe("url");
    await expect(database.stop()).resolves.toBeUndefined();
  });

  it("refuses with both fixes when PGlite is not installed", async () => {
    workspace = makeWorkerWorkspace();
    const started = startDevDatabase({
      root: workspace.root,
      memberRoot: workspace.member,
      member: "example",
      // Only the system folders on PATH: the member installs no `pglite-server`.
      env: { PATH: "/usr/bin:/bin", DATABASE_URL: "" },
    });
    await expect(started).rejects.toThrow(CliUsageError);
    await expect(started).rejects.toThrow(/set DATABASE_URL.*@electric-sql\/pglite-socket/);
  });
});
