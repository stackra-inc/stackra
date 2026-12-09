/**
 * Stackra file contract:
 * Purpose: `PROBLEM_CONTENT_TYPE`, the media type of every refusal body Stackra sends over HTTP:
 *          `application/problem+json` (RFC 9457 section 3).
 * Boundary: a string only; `problemResponse` sets it, and the decoders (`fromProblem`, the generated SDKs) accept it
 *           beside `application/json`, since an older producer still answers the plain ADR 0140 envelope.
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (amendment of 2026-12-09); RFC 9457 (section 3).
 */

/** `application/problem+json`. */
export const PROBLEM_CONTENT_TYPE = "application/problem+json";
