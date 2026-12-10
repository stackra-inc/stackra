/**
 * Stackra file contract:
 * Purpose: `answerFailure(error, { correlationId, reporter })`, the answer of whatever a call threw instead of
 *          answering: a refusal is `answerRefusal`'s (its kind's status and envelope); anything else is reported once to
 *          the `ErrorReporter` with the correlation id and answered 500 with the `internal` problem details
 *          (`problemOf({ kind: internal })`: `{ type, title, status: 500, code: "internal", kind, category,
 *          retryable: false, correlationId }`), so a client always reads the RFC 9457 form of the ADR 0140 envelope
 *          and support finds the report from the id the client holds.
 * Boundary: never throws and never rejects. The 500 says nothing of the error (no message, name or stack); the error
 *           goes to the reporter as it is, whose driver scrubs it. It is the HTTP boundary's one reporting point: it
 *           reports through `reportOnce`, so an error some inner layer reported already is answered without a second
 *           report, and the runtime layers around it (a Worker's `fetch`, a bundle's router) skip the marked error. A
 *           refusal whose envelope cannot be written is a fault, so it is reported and answered 500 too (its details
 *           pass `envelopeDetails` first, so a bigint or a date no longer breaks it).
 * Runtime: node
 * Governing contract: ADR 0140 (decisions 1 to 3: the envelope and the `internal` category); ADR 0232 (decision 8:
 *                     report what was not handled, once; amendments of 2026-12-09: problem details, report once);
 *                     ADR 0184 (decision 6: crashes go to Sentry).
 */
import { ErrorKind, isRefusal, problemOf, problemResponse, reportOnce } from "@stackra/errors";
import type { ErrorReporter } from "@stackra/errors/contracts";

import { answerRefusal } from "#server/functions/answer-refusal.function";

/**
 * The answer of `error`.
 *
 * @example
 * try { answered = await handle(request, container, correlationId); }
 * catch (error) { answered = answerFailure(error, { correlationId, reporter: app.reporter }); }
 */
export function answerFailure(
  error: unknown,
  options: { readonly correlationId: string; readonly reporter: ErrorReporter },
): Response {
  const { correlationId, reporter } = options;
  if (isRefusal(error))
    try {
      return answerRefusal(error, correlationId);
    } catch {
      // its envelope does not serialise: a fault of the refusal's author, reported below
    }
  // once per error: a layer inside that reported it already, or one outside that sees it again, adds no report
  reportOnce(reporter, error, { correlationId });
  // the `internal` row of the one table: category, retry flag, status and title (ADR 0140 decision 3)
  return problemResponse(problemOf({ kind: ErrorKind.Internal }, { correlationId }));
}
