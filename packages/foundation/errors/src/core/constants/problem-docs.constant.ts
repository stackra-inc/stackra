/**
 * Stackra file contract:
 * Purpose: `PROBLEM_DOCS`, the customer page every problem's `type` links into: `<PROBLEM_DOCS>#<code>`, so a client,
 *          a log reader or a support agent can open the explanation of a refusal from the body alone.
 * Boundary: a URL only. The page has a section per kind and per platform code (the ten kinds, the core refusals and
 *           the `TransportCode`s); a domain code of an app lands on the page, whose kind sections still explain what
 *           the client should do. A per-app docs origin is a follow-up of STA-3952.
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (amendment of 2026-12-09); RFC 9457 (section 3.1.1: `type`).
 */

/** The customer "Problem details" page. */
export const PROBLEM_DOCS = "https://docs.stackra.figentra.com/customers/problems";
