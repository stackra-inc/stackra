/**
 * Stackra file contract:
 * Purpose: `ENVELOPE_DETAILS_DEPTH`, how deep `envelopeDetails` walks a refusal's details before it drops what is
 *          below: a detail is a value a client acts on (an id, a count, a limit, a short list), never a whole record.
 * Boundary: a number only. Deeper values are dropped, not truncated, so a cycle never reaches the wire.
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (amendment of 2026-12-09: details are redacted before they leave).
 */

/** The deepest nesting a detail keeps: the details object, a list or object inside it, and two levels more. */
export const ENVELOPE_DETAILS_DEPTH = 4;
