/**
 * Stackra file contract:
 * Purpose: `auditFieldsOf(fields, options)`, the fields an audit entry keeps from what a handler passed to
 *          `ctx.audit` (STA-3977 F6): redacted with the logger's one redaction (`redact` of @stackra/logger: the
 *          built-in credential and personal-data names, `options.redactFields`, and secret shapes inside any string),
 *          then capped at `options.maxFieldsBytes` of JSON (UTF-8 bytes).
 * Boundary: pure; returns a new frozen object and never mutates its input. The pipeline calls it for every entry it
 *           hands to the bound `AuditTrail`, so every driver (Postgres, outbox, a host's) stores the same redacted
 *           fields and none can bypass it. A set over the cap becomes `{ truncated: true, bytes, keys }` (at most 50
 *           key names, each redacted name kept as a name only), so the entry still says what was dropped. Dates
 *           become ISO strings and errors their redacted fields, as in a log line.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 4, amendment of 2026-12-09: audit fields are redacted and capped); ADR 0147
 *                     (decision 1: one redaction); ADR 0184 (decision 5); STA-3957; STA-3977.
 */
import type { Json } from "@stackra/contracts";
import { redact } from "@stackra/logger";

/** How many key names a truncated stub lists. */
const MAX_KEYS = 50;

/** The settings `auditFieldsOf` reads (`AuditConfig`'s). */
interface AuditFieldsOptions {
  /** Extra field names to mask. */
  readonly redactFields?: readonly string[];

  /** The cap on the fields' canonical JSON, in bytes. */
  readonly maxFieldsBytes?: number;
}

/** The default cap, equal to `AuditOptions.maxFieldsBytes`. */
const DEFAULT_MAX_BYTES = 8192;

/**
 * The redacted, capped copy of `fields`.
 *
 * @param fields - what the handler passed to `ctx.audit`.
 * @param options - the bound `AuditConfig`, or nothing for the defaults.
 * @returns the fields to store, frozen.
 * @example
 * auditFieldsOf({ orderId: "ord_1", cardNumber: "4242…" }); // { orderId: "ord_1", cardNumber: "[redacted]" }
 */
export function auditFieldsOf(
  fields: Readonly<Record<string, Json>>,
  options: AuditFieldsOptions = {},
): Readonly<Record<string, Json>> {
  const redacted = redact(fields, options.redactFields ?? []) as Record<string, Json>;
  const bytes = new TextEncoder().encode(JSON.stringify(redacted)).length;
  if (bytes <= (options.maxFieldsBytes ?? DEFAULT_MAX_BYTES)) return Object.freeze(redacted);
  return Object.freeze({
    truncated: true,
    bytes,
    keys: Object.keys(redacted).toSorted().slice(0, MAX_KEYS),
  });
}
