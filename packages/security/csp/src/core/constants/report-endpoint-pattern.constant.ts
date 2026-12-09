/**
 * Stackra file contract:
 * Purpose: `REPORT_ENDPOINT_PATTERN`, what `CspConfig.reportEndpoint` may be: empty (no reporting), an `https://` URL
 *          or an absolute path (`/csp-report`) on the same origin.
 * Boundary: a pattern only. No whitespace, `;`, `,` or quote, so the value can never end a CSP directive or a
 *           `Reporting-Endpoints` entry early. `http://` is refused: a report carries the blocked URL and a sample of the
 *           page. Internal: the schema reads it.
 * Runtime: isomorphic
 * Governing contract: ADR 0237 (edge headers); STA-3979 (F9 of the 2026-12-09 security audit).
 */

/** An empty value, an https URL, or an absolute path, with nothing that could end a header value. */
export const REPORT_ENDPOINT_PATTERN = /^(?:|https:\/\/[^\s;,"']+|\/[^\s;,"']*)$/;
