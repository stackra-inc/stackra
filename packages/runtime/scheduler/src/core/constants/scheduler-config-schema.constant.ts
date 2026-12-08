/**
 * Stackra file contract:
 * Purpose: `SCHEDULER_CONFIG_SCHEMA`, the zod schema this package ships for `SchedulerConfig` (exported as
 *          `SchedulerConfig$`): which driver stores the schedules, how far back a tick catches up missed runs (one
 *          minute to one day), the missed-run policy a schedule takes when it names none, how Cron Triggers drive the
 *          scheduler on the Workers target (`workers`: the mode, the minute trigger's expression, which must be five
 *          valid cron fields, and the most triggers one Worker may take, 1 to 250), and the member namespace
 *          (`STACKRA_SCHEDULER_NAMESPACE`, a lower-case key or empty).
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults and a host's generated `SchedulerConfig$` can `.extend` it. The defaults equal
 *           `SchedulerOptions`' initializers (tested). No credential: the Postgres driver uses the service's own
 *           database connection.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: a package ships its own `X$`); ADR 0173 (no secret values in config);
 *                     ADR 0148 (decision 5); ADR 0542 (decision 4: the `workers` block).
 */
import { Duration, Enum } from "@stackra/contracts";
import { z } from "zod";

import { Misfire } from "#contracts/enums/misfire.enum";
import { SCHEDULE_DRIVERS } from "#core/constants/schedule-drivers.constant";
import { parseCron } from "#core/functions/parse-cron.function";

/** The shortest catch-up window: one tick. */
const MIN_WINDOW_MS = 60_000;

/** The longest catch-up window: one day, so a tick steps at most 1,440 minutes per schedule. */
const MAX_WINDOW_MS = 86_400_000;

/** Whether `value` is a `Duration` from one minute to one day. */
function isWindow(value: unknown): value is Duration {
  if (typeof value !== "string") return false;
  try {
    const milliseconds = Duration.toMilliseconds(value as Duration);
    return milliseconds >= MIN_WINDOW_MS && milliseconds <= MAX_WINDOW_MS;
  } catch {
    return false;
  }
}

/**
 * The most Cron Triggers a Cloudflare account may hold on the Paid plan, which bounds what one Worker can take
 * (Cloudflare limits, 2026-12: 5 on Free, 250 on Paid, no separate per-Worker cap).
 */
const MAX_ACCOUNT_TRIGGERS = 250;

/** Whether `value` is five cron fields `parseCron` accepts. */
function isCron(value: string): boolean {
  try {
    parseCron(value);
    return true;
  } catch {
    return false;
  }
}

/** The shipped `SchedulerConfig$`. */
export const SCHEDULER_CONFIG_SCHEMA = z.object({
  driver: z.enum(SCHEDULE_DRIVERS).default("postgres"),
  catchUpWindow: z
    .custom<Duration>(isWindow, { message: "catchUpWindow is a Duration from 1m to 1d" })
    .default(Duration.hours(1)),
  misfire: z.enum(Enum.values(Misfire) as [Misfire, ...Misfire[]]).default(Misfire.CatchUp),
  workers: z
    .object({
      mode: z.enum(["tick", "triggers"]).default("tick"),
      tickCron: z
        .string()
        .refine(isCron, { message: "tickCron is five cron fields" })
        .default("* * * * *"),
      maxTriggers: z.number().int().min(1).max(MAX_ACCOUNT_TRIGGERS).default(5),
    })
    .default(() => ({ mode: "tick" as const, tickCron: "* * * * *", maxTriggers: 5 })),
  namespace: z
    .string()
    .regex(/^(?:[a-z][a-z0-9-]*)?$/)
    .default(""),
});
