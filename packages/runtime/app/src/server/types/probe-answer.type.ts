/**
 * Stackra file contract:
 * Purpose: `ProbeAnswer`, what `ServerApp.probe` resolves to for a health route: the HTTP status and the JSON body the
 *          generated adapter writes.
 * Boundary: a type only. The body is one public status word and nothing more: no dependency name, no indicator's
 *           detail (the down names go to the error reporter, `NotReadyError`).
 * Runtime: node
 * Governing contract: registry gap R-27 (owner decision 23); ADR 0184 (no detail leaked in operational output);
 *                     STA-3274 (review MEDIUM-1: a bare public readiness body).
 */

/** The answer to `GET /healthz` or `GET /readyz`. */
export interface ProbeAnswer {
  /** 200, or 503 when the app drains or an indicator is down. */
  readonly status: 200 | 503;

  /** `up` or `draining` for liveness; `ready` or `not_ready` for readiness. */
  readonly body: { readonly status: "up" | "draining" | "ready" | "not_ready" };
}
