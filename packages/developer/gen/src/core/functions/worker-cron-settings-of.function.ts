/**
 * Stackra file contract:
 * Purpose: `workerCronSettingsOf`, the `scheduler.workers` settings of a Workers service as gen plans its Cron Triggers
 *          with them: the mode, the minute trigger's expression and the trigger cap, read from Runway's
 *          `config.scheduler.workers` of each environment that sends the service to Workers, over
 *          `ir.workers.cronMode` (the mode the IR builder read) and `WORKER_CRON_DEFAULTS`.
 * Boundary: pure. One generated entry and one facts file serve every Workers environment of the service, so the
 *           environments must agree: a field they set to different values, or to a value of the wrong type, falls back
 *           to the default and is named in `problems`, which `checkWorkerCrons` turns into a warning. Values are
 *           checked only for their type here; the scheduler's config schema checks each one fully when the service
 *           boots (`tickCron` five cron fields, `maxTriggers` 1 to 250).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 4); ADR 0296 (runway config is the last layer).
 */
import { WORKER_CRON_DEFAULTS } from "#core/constants/worker-cron-defaults.constant";
import type { MemberIR } from "#core/types/member-ir.type";

/** Whether `value` is a plain record. */
const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** A cron expression with its fields single-spaced, so two spellings of one expression agree; anything else as is. */
const spaced = (value: unknown): unknown =>
  typeof value === "string" ? value.trim().split(/\s+/).join(" ") : value;

/**
 * The one value `values` agree on, `fallback` when none is set, or `fallback` with a problem when they disagree or one
 * is invalid.
 */
function agreed<T>(
  field: string,
  values: readonly unknown[],
  valid: (value: unknown) => value is T,
  fallback: T,
  problems: string[],
): T {
  const set = values.filter((value) => value !== undefined);
  const invalid = set.filter((value) => !valid(value));
  if (invalid.length > 0) {
    problems.push(`scheduler.workers.${field} is invalid (${JSON.stringify(invalid[0])})`);
    return fallback;
  }
  const distinct = [...new Set(set)] as T[];
  if (distinct.length > 1) {
    problems.push(
      `scheduler.workers.${field} differs across the Workers environments (${distinct.map((value) => JSON.stringify(value)).join(", ")})`,
    );
    return fallback;
  }
  return distinct[0] ?? fallback;
}

/**
 * The Cron Trigger settings of `ir`, with each problem found reading them.
 *
 * @example
 * workerCronSettingsOf(ir); // { mode: "tick", tickCron: "* * * * *", maxTriggers: 5, problems: [] }
 */
export function workerCronSettingsOf(ir: MemberIR): {
  readonly mode: "tick" | "triggers";
  readonly tickCron: string;
  readonly maxTriggers: number;
  readonly problems: readonly string[];
} {
  const blocks = (ir.workers?.environments ?? [])
    .map((environment) => ir.runwayConfig?.[environment]?.["scheduler"]?.["workers"])
    .filter(isRecord);
  const problems: string[] = [];
  const mode = agreed<"tick" | "triggers">(
    "mode",
    blocks.map((block) => block["mode"]),
    (value): value is "tick" | "triggers" => value === "tick" || value === "triggers",
    ir.workers?.cronMode ?? WORKER_CRON_DEFAULTS.mode,
    problems,
  );
  const tickCron = agreed<string>(
    "tickCron",
    blocks.map((block) => spaced(block["tickCron"])),
    (value): value is string => typeof value === "string" && value.split(/\s+/).length === 5,
    WORKER_CRON_DEFAULTS.tickCron,
    problems,
  );
  const maxTriggers = agreed<number>(
    "maxTriggers",
    blocks.map((block) => block["maxTriggers"]),
    (value): value is number => typeof value === "number" && Number.isInteger(value) && value >= 1,
    WORKER_CRON_DEFAULTS.maxTriggers,
    problems,
  );
  return { mode, tickCron, maxTriggers, problems };
}
