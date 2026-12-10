/**
 * Stackra file contract:
 * Purpose: `boundMetricAttributes(attributes)`, the attribute guard every `Metrics` driver applies before it records:
 *          it drops a key that names an id or a person's data (`scopeId`, `tenant.id`, `email`), an exact per-request
 *          key (`url.full`, `client.address`), and a string value that is an identifier (a UUID, a public id such as
 *          `usr_01J…`) or longer than `METRIC_ATTRIBUTE_LIMITS.maxValueLength`, and says how many it dropped, so a
 *          driver can count them.
 * Boundary: pure; returns a new frozen object and never mutates its input. Numbers and booleans are kept: a status code
 *           or a flag is bounded. The caller's names are kept as written. The series limit is the driver's (it holds
 *           the series); this function only decides what one recording may carry.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (decision 3: ids and codes, never values; amendment 2026-12-09, STA-3957); ADR 0184.
 */
import { METRIC_ATTRIBUTE_LIMITS } from "#core/constants/metric-attribute-limits.constant";
import type { TraceAttributes } from "#core/types/trace-attributes.type";

/** A UUID, any version. */
const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

/** A public id (`usr_01J…`, `ord_…`) or a bare ULID: a prefix, an underscore and 16 or more letters and digits. */
const PUBLIC_ID = /^(?:[a-z][a-z\d]{1,7}_)?[\dA-Za-z]{16,}$/;

/** A key in the form the endings hold: lower case, letters and digits only. */
function normalised(key: string): string {
  return key.toLowerCase().replaceAll(/[^a-z\d]/g, "");
}

/** Whether `key` may be a label. */
function keyAllowed(key: string): boolean {
  if (METRIC_ATTRIBUTE_LIMITS.deniedKeys.includes(key)) return false;
  const plain = normalised(key);
  return !METRIC_ATTRIBUTE_LIMITS.deniedEndings.some((ending) => plain.endsWith(ending));
}

/** Whether `value` is bounded: a number, a boolean, or a short string that is not an identifier. */
function valueAllowed(value: string | number | boolean): boolean {
  if (typeof value !== "string") return true;
  if (value.length > METRIC_ATTRIBUTE_LIMITS.maxValueLength) return false;
  // A digit is required for the public-id shape, so a long word (`unauthenticated`) stays a code.
  return !UUID.test(value) && !(PUBLIC_ID.test(value) && /\d/.test(value));
}

/**
 * The attributes a metric may carry, and how many were dropped.
 *
 * @example
 * boundMetricAttributes({ outcome: "ok", scopeId: "scp_01J8ZK3V6Q9X2B7N4M5P0R1T2W" });
 * // { attributes: { outcome: "ok" }, dropped: 1 }
 */
export function boundMetricAttributes(attributes: TraceAttributes = {}): {
  readonly attributes: TraceAttributes;
  readonly dropped: number;
} {
  const kept: Record<string, string | number | boolean> = {};
  let dropped = 0;
  for (const [key, value] of Object.entries(attributes)) {
    if (keyAllowed(key) && valueAllowed(value)) kept[key] = value;
    else dropped += 1;
  }
  return Object.freeze({ attributes: Object.freeze(kept), dropped });
}
