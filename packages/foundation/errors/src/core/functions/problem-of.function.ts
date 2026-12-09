/**
 * Stackra file contract:
 * Purpose: `problemOf(source, context?)`, the RFC 9457 problem details of a refusal, from the one error table: a
 *          `Refusal` (its envelope, kind, status and title), a `ProblemSource` (`{ kind, code?, retryable? }`, for a
 *          transport that refuses without an instance) or a `TransportCode` (a protocol refusal whose status HTTP
 *          fixes, such as 405). The sender's context adds the correlation id, the action key, the request path
 *          (`instance`) and an occurrence `detail`.
 * Boundary: pure; builds data and sends nothing. Every status, title and retry default is read from `ErrorKind` (or
 *           `TransportCode`) meta, never written here or by a caller. The body is a superset of the ADR 0140
 *           envelope (`refusal.toEnvelope()` builds that part, so its rules on `details` hold unchanged), with the
 *           standard members first. `type` is the docs link of the code (`PROBLEM_DOCS#<code>`). `instance` keeps the
 *           path only: a query string is cut, since it can carry personal data. A refusal whose envelope cannot be
 *           built throws as `toEnvelope` does; the HTTP adapter's `answerFailure` turns that into the `internal` one.
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (amendment of 2026-12-09: problem details, generated from one table); ADR 0140
 *                     (decisions 1 to 3); RFC 9457 (sections 3.1 and 3.2).
 */
import { Enum } from "@stackra/contracts";

import { PROBLEM_DOCS } from "#core/constants/problem-docs.constant";
import { ErrorKind } from "#core/enums/error-kind.enum";
import { TransportCode } from "#core/enums/transport-code.enum";
import { isRefusal } from "#core/functions/is-refusal.function";
import type { ErrorEnvelope } from "#core/types/error-envelope.type";
import type { ProblemContext } from "#core/types/problem-context.type";
import type { ProblemDetails } from "#core/types/problem-details.type";
import type { ProblemSource } from "#core/types/problem-source.type";
import type { Refusal } from "#core/bases/refusal.base";

/** The source's kind, envelope and the status and title of its row in the table. */
interface Row {
  readonly kind: ErrorKind;
  readonly envelope: ErrorEnvelope;
  readonly status: number;
  readonly title: string;
}

/** The row of `source`: a refusal's own envelope, a transport code's row, or a bare kind's. */
function rowOf(source: Refusal | ProblemSource | TransportCode, context: ProblemContext): Row {
  const ids = {
    ...(context.correlationId === undefined ? {} : { correlationId: context.correlationId }),
    ...(context.action === undefined ? {} : { action: context.action }),
  };
  if (isRefusal(source)) {
    const meta = Enum.meta(ErrorKind, source.kind);
    return {
      kind: source.kind,
      envelope: source.toEnvelope(ids),
      status: meta.httpStatus,
      title: meta.title,
    };
  }
  if (typeof source === "string") {
    // A transport code: its own status and title (HTTP names a more exact one), its kind's category and retry flag.
    const code = Enum.meta(TransportCode, source);
    const meta = Enum.meta(ErrorKind, code.kind);
    return {
      kind: code.kind,
      envelope: { code: source, category: meta.category, retryable: meta.retryable, ...ids },
      status: code.httpStatus,
      title: code.title,
    };
  }
  const meta = Enum.meta(ErrorKind, source.kind);
  return {
    kind: source.kind,
    envelope: {
      code: source.code ?? source.kind,
      category: meta.category,
      retryable: source.retryable ?? meta.retryable,
      ...ids,
    },
    status: meta.httpStatus,
    title: meta.title,
  };
}

/**
 * The problem details of `source`.
 *
 * @param source - a refusal, `{ kind, code?, retryable? }`, or a `TransportCode`.
 * @param context - the correlation id, action key, request path and occurrence sentence the sender adds.
 * @example
 * problemOf(OrderLockedError.create(), { correlationId: "req_7f3a", instance: "/orders/ord_1/cancel" });
 * // { type: "https://docs.stackra.figentra.com/customers/problems#order_locked", title: "Conflict", status: 409,
 * //   instance: "/orders/ord_1/cancel", code: "order_locked", kind: "conflict", category: "conflict",
 * //   retryable: false, correlationId: "req_7f3a" }
 * problemOf(TransportCode.MethodNotAllowed).status; // 405
 */
export function problemOf(
  source: Refusal | ProblemSource | TransportCode,
  context: ProblemContext = {},
): ProblemDetails {
  const { kind, envelope, status, title } = rowOf(source, context);
  const { code, category, retryable, ...rest } = envelope;
  return {
    type: `${PROBLEM_DOCS}#${code}`,
    title,
    status,
    ...(context.detail === undefined ? {} : { detail: context.detail }),
    // The path only: a query string can carry personal data (ADR 0232 amendment of 2026-12-09).
    ...(context.instance === undefined ? {} : { instance: context.instance.split("?")[0] ?? "" }),
    code,
    kind,
    category,
    retryable,
    ...rest,
  };
}
