/**
 * Stackra file contract:
 * Purpose: `startDevCrons(options)`, the Cron Triggers of a local Workers dev run: at the start of every UTC minute it
 *          asks the running Worker to run its `scheduled` handler for each expression that fires in that minute
 *          (`cronMatches`), through the route `wrangler dev --test-scheduled` serves (`WORKER_DEV_SETTINGS
 *          .scheduledPath`, `?cron=<expression>`), so the minute tick, the outbox relay, the overdue-job sweep and the
 *          stored schedules run in dev as they do on Cloudflare. Answers a handle whose `stop()` ends it.
 * Boundary: sends local HTTP requests only, to `origin`. A firing that fails (the Worker still starting, a handler
 *           that throws) is reported once per expression until one succeeds again, never thrown; an expression it
 *           cannot read is reported once and skipped. The timers are unref'd, so they never keep the CLI alive.
 * Runtime: node
 * Governing contract: ADR 0542 (decision 4: one minute Cron Trigger by default); STA-3294 (Q10).
 */
import { WORKER_DEV_SETTINGS } from "@stackra/runway";

import { cronMatches } from "#node/dev-worker/functions/cron-matches.function";
import type { CliIo } from "#node/types/cli-io.type";

/** One minute in milliseconds. */
const MINUTE = 60_000;

/**
 * Fires `crons` against the Worker at `origin` every minute until stopped.
 *
 * @param options - the distinct Cron Trigger expressions, the Worker's `origin` (`http://127.0.0.1:4000`), where
 *                  failures go (`io`), and in tests the clock (`now`) and the request (`fetch`).
 * @example
 * const crons = startDevCrons({ crons: ["* * * * *"], origin: "http://127.0.0.1:4000", io });
 * // …
 * crons.stop();
 */
export function startDevCrons(options: {
  readonly crons: readonly string[];
  readonly origin: string;
  readonly io: CliIo;
  readonly now?: () => Date;
  readonly fetch?: (url: string) => Promise<{ readonly ok: boolean; readonly status: number }>;
}): { readonly fire: () => Promise<void>; readonly stop: () => void } {
  const { crons, origin, io } = options;
  const now = options.now ?? ((): Date => new Date());
  const send = options.fetch ?? ((url: string) => fetch(url));
  const unreadable = new Set<string>();
  const failing = new Set<string>();

  /** Fires every expression due in the current minute. */
  const fire = async (): Promise<void> => {
    const at = now();
    for (const cron of crons) {
      const due = cronMatches(cron, at);
      if (due === undefined) {
        if (!unreadable.has(cron))
          io.err(`dev: cannot read the Cron Trigger "${cron}"; it is not fired in dev\n`);
        unreadable.add(cron);
        continue;
      }
      if (!due) continue;
      const url = `${origin}${WORKER_DEV_SETTINGS.scheduledPath}?cron=${encodeURIComponent(cron)}`;
      try {
        const answer = await send(url);
        if (!answer.ok) throw new Error(`answered ${answer.status}`);
        failing.delete(cron);
      } catch (error) {
        if (!failing.has(cron))
          io.err(
            `dev: the Cron Trigger "${cron}" did not run: ${error instanceof Error ? error.message : String(error)}\n`,
          );
        failing.add(cron);
      }
    }
  };

  let interval: ReturnType<typeof setInterval> | undefined;
  // The first firing at the next minute's start, then one a minute, as Cloudflare fires them.
  const first = setTimeout(
    () => {
      void fire();
      interval = setInterval(() => void fire(), MINUTE);
      interval.unref();
    },
    MINUTE - (now().getTime() % MINUTE),
  );
  first.unref();
  return {
    fire,
    stop: () => {
      clearTimeout(first);
      if (interval !== undefined) clearInterval(interval);
    },
  };
}
