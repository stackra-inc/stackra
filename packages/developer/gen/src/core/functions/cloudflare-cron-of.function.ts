/**
 * Stackra file contract:
 * Purpose: `cloudflareCronOf`, a Stackra cron expression (five classic fields, as @stackra/scheduler's `parseCron`
 *          reads it: day of the week `0`-`7` with `0` and `7` as Sunday) written as the Cron Trigger expression that
 *          fires at the same minutes, or `undefined` when no Cron Trigger can say it exactly.
 * Boundary: pure. Cloudflare numbers the days of the week from 1 = Sunday to 7 = Saturday, so `* * * * 1` is Monday to
 *           the scheduler and Sunday to Cloudflare, and `0` is outside Cloudflare's range: the day-of-week field is
 *           therefore always written as names (`SUN`..`SAT`, which both read the same), or `*` when it covers every
 *           day. The other four fields mean the same to both and pass through, single-spaced. Classic cron runs an
 *           expression whose day of the month and day of the week are both restricted on either day (OR), and
 *           Cloudflare does not document that rule, so such an expression answers `undefined` and its action stays
 *           with the minute tick, which reads it with `parseCron`. So does a day-of-week field this reader cannot
 *           read (the scheduler refuses it when the action registers, so a valid manifest never has one). Gen cannot
 *           import @stackra/scheduler (it depends on gen), so the day-of-week grammar is read here, the same as
 *           `parseCron`: values, names, `a-b` ranges, `/n` steps on either, and lists of them.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 4); ADR 0148 (decision 4: the cron grammar).
 */

/** The day names Cloudflare and the scheduler both read, indexed by the scheduler's number (0 = Sunday). */
const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"] as const;

/** A value or a step: one or two digits, as `parseCron` takes them. */
const NUMBER = /^\d{1,2}$/;

/** The scheduler's number of day `text` (a number `0`-`7` or an English three-letter name), or `undefined`. */
function dayOf(text: string): number | undefined {
  if (NUMBER.test(text)) return Number(text);
  const index = DAYS.indexOf(text.toUpperCase() as (typeof DAYS)[number]);
  return index === -1 ? undefined : index;
}

/** The days (0 = Sunday) a day-of-week field matches, or `undefined` when it is not valid; 7 folds to 0. */
function daysOf(field: string): ReadonlySet<number> | undefined {
  const days = new Set<number>();
  for (const part of field.split(",")) {
    const [range = "", step, extra] = part.split("/");
    if (extra !== undefined) return undefined;
    const every = step === undefined ? 1 : NUMBER.test(step) ? Number(step) : 0;
    if (every < 1) return undefined;
    let from: number | undefined = 0;
    let to: number | undefined = 7;
    if (range !== "*") {
      const [low = "", high, more] = range.split("-");
      if (more !== undefined) return undefined;
      from = dayOf(low);
      // `5/2` runs from 5 to the end of the range; a lone `5` is just 5 (as `parseCron` reads it).
      to = high === undefined ? (step === undefined ? from : 7) : dayOf(high);
    }
    if (from === undefined || to === undefined || from < 0 || to > 7 || from > to) return undefined;
    for (let day = from; day <= to; day += every) days.add(day === 7 ? 0 : day);
  }
  return days;
}

/**
 * The Cron Trigger expression of `expression`, or `undefined` when none fires at exactly its minutes.
 *
 * @example
 * cloudflareCronOf("30 6 * * 1-5"); // "30 6 * * MON,TUE,WED,THU,FRI"
 * cloudflareCronOf("0  9 * * *"); // "0 9 * * *"
 * cloudflareCronOf("0 9 1 * mon"); // undefined: day of the month OR day of the week
 */
export function cloudflareCronOf(expression: string): string | undefined {
  const fields = expression.trim().split(/\s+/);
  if (fields.length !== 5) return undefined;
  const [minute = "", hour = "", day = "", month = "", weekday = ""] = fields;
  const days = daysOf(weekday);
  if (days === undefined) return undefined;
  const everyDay = days.size === DAYS.length;
  // Both day fields restricted: classic cron ORs them, which Cloudflare does not promise.
  if (day !== "*" && !everyDay) return undefined;
  // In the week's order, Sunday first, as the names' own order.
  const weekdays = everyDay ? "*" : DAYS.filter((_, index) => days.has(index)).join(",");
  return [minute, hour, day, month, weekdays].join(" ");
}
