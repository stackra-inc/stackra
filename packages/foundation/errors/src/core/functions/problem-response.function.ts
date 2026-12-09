/**
 * Stackra file contract:
 * Purpose: `problemResponse(problem, init?)`, the HTTP answer of problem details: the problem's `status`, its JSON as
 *          the body, `Content-Type: application/problem+json` and any extra headers the sender names (`Allow`,
 *          `Retry-After`, `RateLimit-*`, `Connection: close`).
 * Boundary: pure apart from building the `Response` (a global on every runtime Stackra serves from). The status is
 *           always the problem's own, so a caller can never send a body and a status that disagree.
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (amendment of 2026-12-09); RFC 9457 (section 3: the media type).
 */
import { PROBLEM_CONTENT_TYPE } from "#core/constants/problem-content-type.constant";
import type { ProblemDetails } from "#core/types/problem-details.type";

/**
 * The answer of `problem`.
 *
 * @param init - extra headers; a `Content-Type` among them is replaced.
 * @example
 * problemResponse(problemOf(TransportCode.MethodNotAllowed, { correlationId }), { headers: { allow: "GET, HEAD" } });
 */
export function problemResponse(
  problem: ProblemDetails,
  init: { readonly headers?: HeadersInit } = {},
): Response {
  const headers = new Headers(init.headers);
  headers.set("content-type", PROBLEM_CONTENT_TYPE);
  return new Response(JSON.stringify(problem), { status: problem.status, headers });
}
