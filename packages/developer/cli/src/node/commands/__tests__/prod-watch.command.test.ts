/**
 * Stackra file contract:
 * Purpose: unit tests of `ProdWatchCommand` on the console (STA-3695): `run` runs the watch of the named environment
 *          from the working directory and exits with its code; `units` prints the systemd service and timer for the
 *          checkout and the cron line; an unwatched environment, a missing `--env` and an unknown action exit 2.
 * Boundary: test only; `readRunway` returns a parsed runway in memory and `runProdWatch` is mocked, so no Playwright
 *           runs and no file is read.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3695.
 */
import { runCommandForTest } from "@stackra/console/testing";
import { parseRunway } from "@stackra/runway";
import { readRunway } from "@stackra/runway/node";
import { beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { ProdWatchCommand } from "#node/commands/prod-watch.command";
import { runProdWatch } from "#node/prod-watch/functions/run-prod-watch.function";

vi.mock("@stackra/runway/node", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  readRunway: vi.fn(),
}));
vi.mock("#node/prod-watch/functions/run-prod-watch.function", () => ({ runProdWatch: vi.fn() }));

/** The runway of a project that watches production. */
const ROOT = parseRunway("root", {
  version: 3,
  project: "tanel",
  environments: {},
  observability: { prodWatch: { config: "apps/e2e/playwright.prod.config.ts" } },
});

beforeEach(() => {
  vi.mocked(readRunway)
    .mockReset()
    .mockReturnValue(ROOT as never);
  vi.mocked(runProdWatch).mockReset();
});

describe("ProdWatchCommand", () => {
  it("runs the watch from the working directory and exits with its code", async () => {
    vi.mocked(runProdWatch).mockResolvedValue(1);
    const result = await runCommandForTest(
      [ProdWatchCommand],
      ["prod-watch", "run", "--env", "production"],
    );
    expect(result.exitCode).toBe(1);
    expect(readRunway).toHaveBeenCalledWith("/work/runway.yaml", "root");
    expect(vi.mocked(runProdWatch).mock.calls[0]?.slice(0, 2)).toEqual([ROOT, "production"]);
    expect(vi.mocked(runProdWatch).mock.calls[0]?.[2]).toMatchObject({ cwd: "/work" });
  });

  it("prints the systemd units for the checkout and the cron line", async () => {
    const result = await runCommandForTest(
      [ProdWatchCommand],
      ["prod-watch", "units", "--env", "production", "--dir", "/home/build/tanel"],
    );
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("# ~/.config/systemd/user/tanel-prod-watch-production.service");
    expect(result.stdout).toContain("WorkingDirectory=/home/build/tanel");
    expect(result.stdout).toContain("OnUnitActiveSec=15min");
    expect(result.stdout).toContain(
      "systemctl --user enable --now tanel-prod-watch-production.timer",
    );
    expect(result.stdout).toContain('on.schedule.cron "*/15 * * * *"');
    expect(runProdWatch).not.toHaveBeenCalled();
  });

  it("refuses an unwatched environment, a missing --env and an unknown action", async () => {
    for (const args of [
      ["prod-watch", "run", "--env", "staging"],
      ["prod-watch", "run"],
      ["prod-watch", "start", "--env", "production"],
    ]) {
      const result = await runCommandForTest([ProdWatchCommand], args);
      expect(result.exitCode, args.join(" ")).toBe(2);
    }
    expect(runProdWatch).not.toHaveBeenCalled();
  });
});
