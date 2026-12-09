/**
 * Stackra file contract:
 * Purpose: `TransportCode`, the refusal codes a transport answers before any action runs (a method no route serves, a
 *          body too large, too slow or not JSON, a gateway whose service binding failed), each mapped to the
 *          `ErrorKind` it reports and to the HTTP status the protocol fixes for it (405, 413, 408, 400, 503).
 * Boundary: an `Enum.of` value plus the type of the same name, read by `problemOf` and `problemTable` only. A code
 *           here is never a new kind: it reports its kind's category and retry flag, and differs from the kind's row
 *           only where HTTP itself names a more exact status (405 needs `Allow`, 413 and 408 tell a client not to
 *           resend the same body). Adding a code needs a row in the customer "Problem details" page and in the
 *           ADR 0232 amendment of 2026-12-09; adding a kind stays an ADR 0140 change.
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (amendment of 2026-12-09: one generated error table); ADR 0140 (decisions 2 and 3);
 *                     ADR 0231 (snake_case codes); RFC 9110 (sections 15.5.6, 15.5.9 and 15.5.14).
 */
import { Enum } from "@stackra/contracts";

import { ErrorKind } from "#core/enums/error-kind.enum";

/**
 * The transport refusal codes. Read a code's data with `Enum.meta(TransportCode, code)`.
 *
 * @example
 * Enum.meta(TransportCode, TransportCode.MethodNotAllowed);
 * // { kind: "validation", title: "Method not allowed", httpStatus: 405 }
 */
export const TransportCode = Enum.of({
  /** The path is served, but not under this method; the answer names the served ones in `Allow`. */
  MethodNotAllowed: [
    "method_not_allowed",
    { kind: ErrorKind.Validation, title: "Method not allowed", httpStatus: 405 },
  ],
  /** The body is larger than the call's cap. */
  PayloadTooLarge: [
    "payload_too_large",
    { kind: ErrorKind.Validation, title: "Payload too large", httpStatus: 413 },
  ],
  /** The body did not arrive within the read deadline; the connection closes. */
  RequestTimeout: [
    "request_timeout",
    { kind: ErrorKind.Unavailable, title: "Request timeout", httpStatus: 408 },
  ],
  /** The body is not the JSON object the call reads. */
  InvalidBody: [
    "invalid_body",
    { kind: ErrorKind.Validation, title: "Invalid body", httpStatus: 400 },
  ],
  /** The gateway could not reach the service behind it (no binding, or the binding threw). */
  UpstreamUnavailable: [
    "upstream_unavailable",
    { kind: ErrorKind.Unavailable, title: "Upstream unavailable", httpStatus: 503 },
  ],
});

/** One of the codes above. */
export type TransportCode = Enum.Value<typeof TransportCode>;
