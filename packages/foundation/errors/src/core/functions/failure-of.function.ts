/**
 * Stackra file contract:
 * Purpose: `failureOf`, the one form a store row keeps of a failed attempt: a refusal's code and message (written for
 *          callers, so safe to keep), and for any other error the code `internal` and the message `internal`, with
 *          the error reporter's event id when the caller has one, so the row leads to the report and never holds an
 *          unknown error's own text (a driver's message can carry a query, a host or a row value).
 * Boundary: pure. The caller reports the unknown error itself (`ErrorReporter.report`); this function never sees the
 *           reporter.
 * Runtime: isomorphic
 * Governing contract: ADR 0140 (refusals are answers, faults are reported); ADR 0148 (2026-12-09 amendment,
 *                     STA-3965).
 */
import { isRefusal } from "#core/functions/is-refusal.function";
import type { StoredFailure } from "#core/types/stored-failure.type";

/** The code and message of an error that is not a refusal. */
const INTERNAL = "internal";

/**
 * The stored form of `error`.
 *
 * @param eventId - the reporter's event id of `error`, when the caller has one.
 * @example
 * await driver.retry(message.id, availableAt, failureOf(error));
 */
export function failureOf(error: unknown, eventId?: string): StoredFailure {
  if (isRefusal(error)) return { code: error.code, message: error.message };
  return {
    code: INTERNAL,
    message: eventId === undefined || eventId === "" ? INTERNAL : `${INTERNAL} (event ${eventId})`,
  };
}
