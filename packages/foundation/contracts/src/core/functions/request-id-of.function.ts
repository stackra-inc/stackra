/**
 * Stackra file contract:
 * Purpose: `requestIdOf(headers)`, the request id a request carries: `REQUEST_ID_HEADER` (`x-request-id`), else the
 *          first of `LEGACY_REQUEST_ID_HEADERS` that holds one (accepted until 0.38.0), else `undefined`.
 * Boundary: pure. A value is taken only when it is a plain id (word characters, `.`, `:`, `-`, 1 to 128), so nothing a
 *           caller sends is echoed into a body, a log line or a report as it came; a header that is not one is skipped,
 *           and the next name is tried. It decides nothing about trust: the edge regenerates the id on public ingress.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (amendment of 2026-12-09: one correlation id); ADR 0140 (decision 1); STA-3949.
 */
import { LEGACY_REQUEST_ID_HEADERS } from "#core/constants/legacy-request-id-headers.constant";
import { REQUEST_ID_HEADER } from "#core/constants/request-id-header.constant";

/** An id safe to echo: word characters, dots, colons and dashes, 1 to 128 of them. */
const PLAIN_ID = /^[\w.:-]{1,128}$/;

/**
 * The request id `headers` carry, canonical header first.
 *
 * @example
 * requestIdOf(new Headers({ "x-request-id": "req_7f3a" })); // "req_7f3a"
 * requestIdOf(new Headers({ "x-figentra-request-id": "0b1c" })); // "0b1c" (a legacy edge, until 0.38.0)
 * requestIdOf(new Headers({ "x-request-id": "not an id" })); // undefined
 */
export function requestIdOf(headers: Headers): string | undefined {
  for (const name of [REQUEST_ID_HEADER, ...LEGACY_REQUEST_ID_HEADERS]) {
    const value = headers.get(name);
    if (value !== null && PLAIN_ID.test(value)) return value;
  }
  return undefined;
}
