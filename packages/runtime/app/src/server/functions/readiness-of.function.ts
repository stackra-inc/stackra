/**
 * Stackra file contract:
 * Purpose: `readinessOf(indicators, options)`, the readiness check behind `GET /readyz`: one round runs every
 *          `HealthIndicator` at once, each capped at `HEALTH_TIMEOUT_MS` (one that throws or does not answer in time
 *          counts as down; `degraded` still serves), and answers the names of the down ones. Rounds are single-flight
 *          (callers that arrive while a round runs share it) and a finished round is reused for `READINESS_CACHE_MS`,
 *          so the public route costs at most one round per window however often it is called. `onNotReady` is called
 *          with the down names only when the set of down indicators changes to a non-empty one (ready to not ready, or
 *          another set of names); a recovery to ready resets it, so the next failure is reported again. A caller
 *          looping the public route therefore cannot drive one report per round (`createApp` reports a
 *          `NotReadyError`, which an error reporter would otherwise count against its quota).
 * Boundary: runs the indicators and keeps the last result in the closure; no HTTP, no timer left running. Names only:
 *           an indicator's detail never leaves `check()`. The clock is injectable for tests.
 * Runtime: node
 * Governing contract: registry gap R-27 (owner decision 23); ADR 0184 (no detail in operational output); STA-3274
 *                     (review MEDIUM-1: single-flight and cached readiness).
 */
import { HealthStatus } from "@stackra/contracts";
import type { HealthIndicator } from "@stackra/contracts";

import { HEALTH_TIMEOUT_MS } from "#server/constants/health-timeout.constant";
import { READINESS_CACHE_MS } from "#server/constants/readiness-cache.constant";

/** One indicator's status, `down` when it throws or runs past the timeout. */
async function statusOf(indicator: HealthIndicator): Promise<HealthStatus> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<HealthStatus>((resolve) => {
    timer = setTimeout(() => resolve(HealthStatus.Down), HEALTH_TIMEOUT_MS);
  });
  try {
    return await Promise.race([indicator.check().then((report) => report.status), timeout]);
  } catch {
    return HealthStatus.Down;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The cached, single-flight readiness check over `indicators`.
 *
 * @param indicators - the health indicators one round runs.
 * @param options - `cacheMs`: how long a round is reused (default `READINESS_CACHE_MS`); `now`: the clock in
 *                  milliseconds (default `Date.now`); `onNotReady`: called with the down names when a round's set of down
 *                  indicators differs from the last one reported (a recovery clears what was reported).
 * @returns a function answering the down indicators' names (empty when ready).
 * @example
 * const readiness = readinessOf(indicators, { onNotReady: (down) => reporter.report(new NotReadyError(down)) });
 * (await readiness()).down; // []
 */
export function readinessOf(
  indicators: readonly HealthIndicator[],
  options: {
    readonly cacheMs?: number;
    readonly now?: () => number;
    readonly onNotReady?: (down: readonly string[]) => void;
  } = {},
): () => Promise<{ readonly down: readonly string[] }> {
  const cacheMs = options.cacheMs ?? READINESS_CACHE_MS;
  const now = options.now ?? Date.now;
  let running: Promise<{ readonly down: readonly string[] }> | undefined;
  let last: { readonly at: number; readonly down: readonly string[] } | undefined;
  // The down set last reported, as a stable key ("" while ready), so an unchanged failure is reported once.
  let reported = "";
  const round = async (): Promise<{ readonly down: readonly string[] }> => {
    const statuses = await Promise.all(indicators.map(statusOf));
    const down = indicators
      .filter((_, index) => statuses[index] === HealthStatus.Down)
      .map((indicator) => indicator.name);
    last = { at: now(), down };
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts a copy made here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
    const key = [...down].sort().join("\n");
    if (key !== reported) {
      reported = key;
      if (down.length > 0) options.onNotReady?.(down);
    }
    return { down };
  };
  return () => {
    if (last !== undefined && now() - last.at < cacheMs)
      return Promise.resolve({ down: last.down });
    // A round in flight is shared: a burst of requests runs the checks once.
    running ??= round().finally(() => {
      running = undefined;
    });
    return running;
  };
}
