/**
 * Stackra file contract:
 * Purpose: `prodWatchPlan(root, environment)`, the production watch of one environment as the root runway declares it
 *          in `observability.prodWatch` (STA-3695), with `PROD_WATCH_DEFAULTS` filled in: the Playwright command, the
 *          run's variables, the timer's period (and its cron line) and whether a deploy starts a run. `undefined` when
 *          the runway declares no watch or does not watch that environment, so a caller does nothing.
 * Boundary: pure; reads the parsed root runway only. The watch's own rules live in `@stackra/testing/e2e`
 *           (`prodWatchPreset`, `watchFaults`, `fileFindings`).
 * Runtime: isomorphic
 * Governing contract: ADR 0184; STA-3695.
 */
import { PROD_WATCH_DEFAULTS } from "#core/constants/prod-watch-defaults.constant";
import type { RunwayEnvironment } from "#core/enums/runway-environment.enum";
import type { ProdWatchPlan } from "#core/types/prod-watch-plan.type";
import type { RootRunway } from "#core/types/root-runway.type";

/**
 * The cron line of a timer every `minutes`: a divisor of an hour runs on the minute grid, a whole number of hours on
 * the hour grid, anything else at the nearest such period (cron has no "every 25 minutes").
 */
function cronOf(minutes: number): string {
  if (minutes < 60) {
    // The longest divisor of an hour that is not longer than the period (the schema keeps it at five or more).
    const step = [30, 20, 15, 12, 10, 6, 5].find((each) => each <= minutes) ?? 5;
    return `*/${step} * * * *`;
  }
  const hours = Math.min(24, Math.max(1, Math.round(minutes / 60)));
  return hours >= 24 ? "0 0 * * *" : `0 */${hours} * * *`;
}

/**
 * The production watch of `environment`, or `undefined` when it is not watched.
 *
 * @param root - the parsed root runway.
 * @param environment - the environment a caller deploys or schedules.
 * @example
 * prodWatchPlan(root, "production");
 * // { environment: "production", config: "apps/e2e/playwright.prod.config.ts",
 * //   command: ["pnpm", "exec", "playwright", "test", "--config", "apps/e2e/playwright.prod.config.ts"],
 * //   env: { PROD_WATCH_ENV: "production" }, everyMinutes: 15, cron: "*\/15 * * * *", afterDeploy: true }
 */
export function prodWatchPlan(
  root: RootRunway,
  environment: RunwayEnvironment | string,
): ProdWatchPlan | undefined {
  const watch = root.observability?.prodWatch;
  if (watch === undefined) return undefined;
  const environments = watch.environments ?? PROD_WATCH_DEFAULTS.environments;
  const watched = environments.find((each) => each === environment);
  if (watched === undefined) return undefined;
  const everyMinutes = watch.everyMinutes ?? PROD_WATCH_DEFAULTS.everyMinutes;
  return {
    environment: watched,
    config: watch.config,
    command: ["pnpm", "exec", "playwright", "test", "--config", watch.config],
    env: { PROD_WATCH_ENV: watched },
    everyMinutes,
    cron: cronOf(everyMinutes),
    afterDeploy: watch.afterDeploy ?? PROD_WATCH_DEFAULTS.afterDeploy,
  };
}
