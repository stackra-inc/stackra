/**
 * Stackra file contract:
 * Purpose: `cronMatches(expression, at)`, whether a five-field Cron Trigger expression fires in the UTC minute of `at`,
 *          as Cloudflare reads one: minute, hour, day of month, month and day of week, each `*`, a number, a range
 *          `a-b`, a step `*\/n` or `a-b/n`, or a list of those; month and weekday names (`JAN`, `MON`); weekday 7 is
 *          Sunday as 0 is; when both the day of month and the day of week are restricted, either one matching fires
 *          (the classic cron rule). The local Workers dev run fires its Cron Triggers with it, since `wrangler dev`
 *          does not fire them on its own.
 * Boundary: pure. An expression it cannot read (another field count, `L`, `W`, `#`, `?`, an out-of-range value)
 *           answers `undefined` instead of guessing, and the caller says so once.
 * Runtime: node
 * Governing contract: ADR 0542 (decision 4: the Cron Triggers); STA-3294 (Q10).
 */

/** The bounds and names of each field, in order. */
const FIELDS: readonly { min: number; max: number; names?: readonly string[] }[] = [
  { min: 0, max: 59 },
  { min: 0, max: 23 },
  { min: 1, max: 31 },
  {
    min: 1,
    max: 12,
    names: ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"],
  },
  // 7 is Sunday too; it is folded onto 0 below.
  { min: 0, max: 7, names: ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"] },
];

/** One value of a field: a number or a name; undefined when it is neither or out of bounds. */
function valueOf(text: string, field: (typeof FIELDS)[number]): number | undefined {
  const upper = text.toUpperCase();
  const named = field.names?.indexOf(upper) ?? -1;
  // Month names count from 1, weekday names from 0.
  const value = named >= 0 ? named + field.min : /^\d+$/.test(text) ? Number(text) : Number.NaN;
  return Number.isInteger(value) && value >= field.min && value <= field.max ? value : undefined;
}

/** The set of values one field allows, or undefined when it does not read. */
function valuesOf(text: string, field: (typeof FIELDS)[number]): Set<number> | undefined {
  const values = new Set<number>();
  for (const part of text.split(",")) {
    const [range = "", stepText] = part.split("/");
    const step = stepText === undefined ? 1 : Number(stepText);
    if (!Number.isInteger(step) || step < 1) return undefined;
    let low: number | undefined;
    let high: number | undefined;
    if (range === "*") {
      low = field.min;
      high = field.max;
    } else if (range.includes("-")) {
      const [from = "", to = ""] = range.split("-");
      low = valueOf(from, field);
      high = valueOf(to, field);
    } else {
      low = valueOf(range, field);
      // `5/15` runs from 5 to the end of the field, as cron reads it.
      high = stepText === undefined ? low : field.max;
    }
    if (low === undefined || high === undefined || low > high) return undefined;
    for (let value = low; value <= high; value += step) values.add(value);
  }
  return values;
}

/**
 * Whether `expression` fires in the UTC minute of `at`; undefined when it cannot be read.
 *
 * @param expression - a five-field Cron Trigger expression (`* * * * *`, `0 3 * * MON-FRI`).
 * @param at - the moment; its UTC minute is checked.
 * @example
 * cronMatches("*\/5 * * * *", new Date("2026-12-08T10:15:00Z")); // true
 */
export function cronMatches(expression: string, at: Date): boolean | undefined {
  const parts = expression.trim().split(/\s+/);
  if (parts.length !== FIELDS.length) return undefined;
  const sets = parts.map((part, index) => valuesOf(part, FIELDS[index] as (typeof FIELDS)[number]));
  if (sets.some((set) => set === undefined)) return undefined;
  const [minutes, hours, days, months, weekdays] = sets as Set<number>[];
  if (weekdays?.has(7)) weekdays.add(0);
  const dayRestricted = parts[2] !== "*";
  const weekdayRestricted = parts[4] !== "*";
  const dayOk = days?.has(at.getUTCDate()) ?? false;
  const weekdayOk = weekdays?.has(at.getUTCDay()) ?? false;
  const dayMatches = dayRestricted && weekdayRestricted ? dayOk || weekdayOk : dayOk && weekdayOk;
  return (
    (minutes?.has(at.getUTCMinutes()) ?? false) &&
    (hours?.has(at.getUTCHours()) ?? false) &&
    (months?.has(at.getUTCMonth() + 1) ?? false) &&
    dayMatches
  );
}
