/**
 * Stackra file contract:
 * Purpose: `ProblemSource`, a refusal a transport answers without a `Refusal` instance: its kind, and optionally the
 *          code (else the kind's own) and the retry flag (else the kind's default).
 * Boundary: a type only, read by `problemOf`. A transport whose code has its own status uses a `TransportCode`
 *           instead, so a status is never written beside a kind by hand.
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (amendment of 2026-12-09); ADR 0140.
 */
import type { ErrorKind } from "#core/enums/error-kind.enum";

/** `{ kind, code?, retryable? }`. */
export interface ProblemSource {
  /** The kind, which gives the category, the status, the title and the default retry flag. */
  readonly kind: ErrorKind;

  /** The snake_case code; the kind itself when left out (`not_found`). */
  readonly code?: string;

  /** Whether the same call may succeed later; the kind's default when left out. */
  readonly retryable?: boolean;
}
