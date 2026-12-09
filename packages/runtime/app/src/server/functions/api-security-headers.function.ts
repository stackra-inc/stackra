/**
 * Stackra file contract:
 * Purpose: `apiSecurityHeaders`, the security headers every answer of a generated API carries by default (STA-3979, F2
 *          of the 2026-12-09 security audit): `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, a
 *          `Content-Security-Policy` that allows nothing (`default-src 'none'; frame-ancestors 'none'; base-uri 'none';
 *          form-action 'none'`), `Referrer-Policy: no-referrer`, `Cross-Origin-Resource-Policy: same-site` and
 *          `Strict-Transport-Security` (two years, subdomains).
 * Boundary: pure; it answers headers, never a `Response`, so the generated adapter (`answerHttp`) and the Workers
 *           adapter (`answerWorkerCall`) set them on every answer beside the CORS headers and `apiCacheControl`, and
 *           they replace what a handler set: the policy is not a per-app option. An API answers JSON, errors, event
 *           streams and files, never a page, so the policy that allows nothing costs no endpoint anything; a browser
 *           that is sent a response by mistake cannot run it or frame it. `Cross-Origin-Resource-Policy` governs only
 *           no-cors loads (an `<img>` or `<script>` on another site): a CORS `fetch` from an allowed origin
 *           (`CorsConfig`) is unaffected. The web surface's headers, with the nonce policy and the host's additions,
 *           are `@stackra/csp`'s (`securityHeaders`), applied by the edge. The HSTS header is ignored by a browser on
 *           plain http, so it is safe in dev.
 * Runtime: node
 * Governing contract: ADR 0237 (the gateway applies headers; edge headers); ADR 0325 (rule 22); ADR 0437; STA-3979.
 */

/** The fixed headers, in the order they are set. */
const API_SECURITY_HEADERS: readonly (readonly [string, string])[] = Object.freeze([
  ["x-content-type-options", "nosniff"],
  ["x-frame-options", "DENY"],
  [
    "content-security-policy",
    "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  ],
  ["referrer-policy", "no-referrer"],
  ["cross-origin-resource-policy", "same-site"],
  ["strict-transport-security", "max-age=63072000; includeSubDomains"],
]);

/**
 * The security headers to set on every API answer.
 *
 * @example
 * for (const [name, value] of apiSecurityHeaders()) response.headers.set(name, value);
 */
export function apiSecurityHeaders(): Headers {
  return new Headers(API_SECURITY_HEADERS as [string, string][]);
}
