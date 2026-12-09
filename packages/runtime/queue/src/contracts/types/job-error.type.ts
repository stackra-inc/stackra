/**
 * Stackra file contract:
 * Purpose: `JobError`, what a stored job keeps of the failure of its last attempt: the machine code and the message.
 * Boundary: a type only, made by `failureOf` of @stackra/errors. A refusal gives its snake_case code and message; any
 *           other error is `internal` for both, so no row keeps an unknown error's own text (it can carry a host, a
 *           query or a value) and the reporter holds the detail (STA-3965).
 * Runtime: isomorphic
 * Governing contract: ADR 0148 (decision 1; 2026-12-09 amendment); ADR 0140 (refusal codes); ADR 0231 (snake_case codes).
 */

/** The failure of a job's last attempt. */
export interface JobError {
  /** The refusal's code (`provider_unavailable`), or `internal` for any other error. */
  readonly code: string;

  /** The refusal's message, or `internal` for any other error. */
  readonly message: string;
}
