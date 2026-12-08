/**
 * Stackra file contract:
 * Purpose: unit tests of `runProdWatch` (STA-3695): an environment the runway does not watch runs nothing; a watched one
 *          runs the plan's Playwright command from the repository root with `PROD_WATCH_ENV` and `PROD_WATCH_STARTED`,
 *          streams its lines, and resolves 0; a failed run resolves 1 with its first line, never throws.
 * Boundary: test only; a fake runner records the call, so no Playwright runs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3695.
 */
import { parseRunway, type RootRunway } from "@stackra/runway";
import type { CommandRunner } from "@stackra/runway/node";
import { describe, expect, it } from "@stackra/testing";

import { runProdWatch } from "#node/prod-watch/functions/run-prod-watch.function";

/** A root runway that watches production with `config`. */
const ROOT = parseRunway("root", {
  version: 3,
  project: "tanel",
  environments: {},
  observability: { prodWatch: { config: "apps/e2e/playwright.prod.config.ts" } },
}) as RootRunway;

const NOW = () => new Date("2026-12-08T10:00:00.000Z");

/** A runner whose Playwright run fails with two specs. */
const failingRun: CommandRunner = async () => {
  throw new Error("pnpm exec failed: 2 failed\n  [ar-phone-dark] pricing");
};

describe("runProdWatch", () => {
  it("runs nothing for an environment the runway does not watch", async () => {
    const calls: string[] = [];
    const run: CommandRunner = async (command) => {
      calls.push(command);
      return "";
    };
    expect(
      await runProdWatch(ROOT, "staging", { cwd: "/repo", log: () => {}, run }),
    ).toBeUndefined();
    expect(calls).toEqual([]);
  });

  it("runs the plan's command from the root with the run's variables and streams its lines", async () => {
    const seen: {
      command: string;
      args: readonly string[];
      cwd: string | undefined;
      env: Record<string, string>;
    }[] = [];
    const lines: string[] = [];
    const run: CommandRunner = async (command, args, options) => {
      seen.push({ command, args, cwd: options.cwd, env: { ...options.env } });
      options.onLine?.("8 passed");
      return "";
    };
    expect(
      await runProdWatch(ROOT, "production", {
        cwd: "/repo",
        log: (line) => lines.push(line),
        now: NOW,
        run,
      }),
    ).toBe(0);
    expect(seen).toEqual([
      {
        command: "pnpm",
        args: ["exec", "playwright", "test", "--config", "apps/e2e/playwright.prod.config.ts"],
        cwd: "/repo",
        env: { PROD_WATCH_ENV: "production", PROD_WATCH_STARTED: "2026-12-08T10:00:00.000Z" },
      },
    ]);
    expect(lines).toEqual([
      "production watch of production: pnpm exec playwright test --config apps/e2e/playwright.prod.config.ts",
      "8 passed",
      "production watch of production: no faults",
    ]);
  });

  it("resolves 1 with the first line of a failed run and never throws", async () => {
    const lines: string[] = [];
    expect(
      await runProdWatch(ROOT, "production", {
        cwd: "/repo",
        log: (line) => lines.push(line),
        run: failingRun,
      }),
    ).toBe(1);
    expect(lines.at(-1)).toBe("production watch of production failed: pnpm exec failed: 2 failed");
  });
});
