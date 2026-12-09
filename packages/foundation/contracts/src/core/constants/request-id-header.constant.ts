/**
 * Stackra file contract:
 * Purpose: `REQUEST_ID_HEADER`, the one header a request's correlation id travels in: `x-request-id`. The edge Worker
 *          and the product API gateway set it on the request they forward and on the answer the client gets; the
 *          server runtime reads it (`correlationIdOf`) and every answer echoes it. Its value is the envelope's
 *          `correlationId`, the pipeline's `callId`, the log record's `requestId`, the span's `requestId`, the error
 *          report's and the audit and outbox rows' `correlationId`: one id from the edge to the outbox.
 * Boundary: a constant, lower case as `Headers` stores it. The edge regenerates it on public ingress, so a client's
 *           own value is never trusted there; the names it replaces are `LEGACY_REQUEST_ID_HEADERS`.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (amendment of 2026-12-09: one correlation id); ADR 0140 (decision 1: `correlationId`);
 *                     ADR 0437 (the edge signs it); STA-3949.
 */

/** The header the request's correlation id travels in, both ways. */
export const REQUEST_ID_HEADER = "x-request-id";
