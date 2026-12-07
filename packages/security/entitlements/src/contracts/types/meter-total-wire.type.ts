/**
 * Stackra file contract:
 * Purpose: `MeterTotalWire`, the usage service's answer to `meters.meter.total@1` as it travels: one meter's total in
 *          the call's own scope over `[from, to)`, the window it was read for, and how long the answer may be cached.
 * Boundary: a type only; the fields `ServiceMeterTotalsDriver` reads and checks. The window travels as ISO text, so the
 *           reader can refuse an answer for any window other than the one it asked for.
 * Runtime: isomorphic
 * Governing contract: ADR 0216 (decisions 3 and 5, as amended 2026-12-07: totals from the usage service); ADR 0260
 *                     (decision 3: JSON is the wire); STA-3542.
 */

/** One meter's total in one scope and window, as the usage service sends it. */
export interface MeterTotalWire {
  /** The scope the total is for; null for a platform-wide answer, which a quota check never trusts. */
  readonly scopeId: string | null;

  /** The meter's name, as the action's `meter.name` declares it (`ai.tokens`). */
  readonly meter: string;

  /** The window's start, inclusive, as ISO text. */
  readonly from: string;

  /** The window's end, exclusive, as ISO text. */
  readonly to: string;

  /** The meter's aggregate over the window: a count, a sum of units, a maximum, the last value or a distinct count. */
  readonly total: number;

  /** Seconds the answer may be served from a cache; 0 asks again on every check. */
  readonly maxAgeSeconds: number;
}
