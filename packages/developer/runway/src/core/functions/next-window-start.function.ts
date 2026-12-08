/**
 * Stackra file contract:
 * Purpose: `nextWindowStart(window, now)`, the next start of a weekly maintenance window (ADR 0544 decisions 5 and 8):
 *          the instant a restart-only setting, an extension upgrade or a planned switchover is scheduled for. The window
 *          names a weekday and an `HH:MM` start in an IANA time zone (`Europe/Berlin`), so a daylight-saving change moves
 *          the instant, not the local time.
 * Boundary: pure; uses only `Intl.DateTimeFormat` to find the zone's offset. A window that has already started this
 *           week but is still open answers its start (the scheduler then runs at once); after it closes, next week's.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 5, 8; proposed, STA-3616).
 */
import type { MaintenanceWindow } from "#core/types/maintenance-window.type";

/** Weekday names in `Date.getUTCDay` order. */
const DAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;

/** The zone's offset from UTC at `at`, in milliseconds (positive east of Greenwich). */
function offsetOf(timeZone: string, at: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const part = (type: string): number =>
    Number(parts.find((entry) => entry.type === type)?.value ?? 0);
  const local = Date.UTC(
    part("year"),
    part("month") - 1,
    part("day"),
    part("hour"),
    part("minute"),
    part("second"),
  );
  return local - Math.floor(at.getTime() / 1000) * 1000;
}

/**
 * The next start of `window` at or after `now` (or the current one when it is open).
 *
 * @example
 * nextWindowStart({ day: "sunday", start: "02:00", minutes: 120, timeZone: "Europe/Berlin" }, new Date("2026-12-08T12:00:00Z"));
 * // 2026-12-13T01:00:00.000Z
 */
export function nextWindowStart(window: MaintenanceWindow, now: Date): Date {
  const [hour, minute] = window.start.split(":").map(Number) as [number, number];
  const target = DAYS.indexOf(window.day);
  // The calendar date in the zone today, then each of the next eight days.
  const zoned = new Date(now.getTime() + offsetOf(window.timeZone, now));
  for (let ahead = -1; ahead <= 7; ahead += 1) {
    const day = new Date(
      Date.UTC(zoned.getUTCFullYear(), zoned.getUTCMonth(), zoned.getUTCDate() + ahead),
    );
    if (day.getUTCDay() !== target) continue;
    const guess = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hour, minute);
    // Two passes settle the offset on either side of a daylight-saving change.
    let start = guess - offsetOf(window.timeZone, new Date(guess));
    start = guess - offsetOf(window.timeZone, new Date(start));
    if (start + window.minutes * 60_000 > now.getTime()) return new Date(start);
  }
  // Unreachable: some day of the next eight is the window's weekday.
  return new Date(now.getTime() + 7 * 86_400_000);
}
