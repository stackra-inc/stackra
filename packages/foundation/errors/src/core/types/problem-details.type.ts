/**
 * Stackra file contract:
 * Purpose: `ProblemDetails`, the RFC 9457 `application/problem+json` body of a refusal: the standard members (`type`,
 *          `title`, `status`, `detail`, `instance`) plus, as extension members, every field of the ADR 0140 envelope
 *          (`code`, `category`, `retryable`, `details`, `fieldErrors`, `correlationId`, `action`) and the refusal's
 *          `kind`.
 * Boundary: a type only; `problemOf` builds it and `fromProblem` reads it back. It extends `ErrorEnvelope`, so every
 *           client written against the envelope keeps reading the same fields from the same places: the problem form
 *           only adds members. Optional members are absent, never `undefined`. `title` is the kind's fixed phrase
 *           (or a `TransportCode`'s), never the refusal's message. The shape of `details` is the envelope's and is
 *           owned by `Refusal.toEnvelope` (redaction rules live there, STA-3953).
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (amendment of 2026-12-09); ADR 0140 (decision 1: the envelope); RFC 9457 (sections 3
 *                     and 3.2: extension members).
 */
import type { ErrorKind } from "#core/enums/error-kind.enum";
import type { ErrorEnvelope } from "#core/types/error-envelope.type";

/** `{ type, title, status, detail?, instance?, code, kind, category, retryable, details?, fieldErrors?, correlationId?, action? }`. */
export interface ProblemDetails extends ErrorEnvelope {
  /** The docs link of the code: `PROBLEM_DOCS#<code>` (RFC 9457 `type`). */
  readonly type: string;

  /** The kind's (or transport code's) fixed short summary, the same for every occurrence (RFC 9457 `title`). */
  readonly title: string;

  /** The HTTP status the answer is sent with (RFC 9457 `status`). */
  readonly status: number;

  /** A sentence for this occurrence that says nothing the caller may not see (RFC 9457 `detail`). */
  readonly detail?: string;

  /** The request this occurrence answered, as a URI reference: its path, never its query (RFC 9457 `instance`). */
  readonly instance?: string;

  /** The refusal's kind; `category` is the kind's category (they differ only for `failed_precondition`). */
  readonly kind: ErrorKind;
}
