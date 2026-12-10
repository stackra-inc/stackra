/**
 * Stackra file contract:
 * Purpose: `EdgeHeader`, the names of the headers the edge Worker forwards on `/api/*`: who the request is for (tenant,
 *          product, surface, realm), the request id and timestamp the signature covers, and the HMAC itself; with
 *          typed-route signing on, also the public host and the header-only HMAC a typed Encore call is checked by. The API
 *          pipeline trusts the first four only with a valid, fresh signature; without one only public endpoints answer.
 *          The request id is the request's one correlation id, in the one header every hop uses (`REQUEST_ID_HEADER`,
 *          `x-request-id`); `LegacyRequestId` (`x-figentra-request-id`) is the name it had until 0.38, which the edge
 *          still sends beside it and the guard still reads, for one release (ADR 0147 amendment of 2026-12-09).
 * Boundary: an `Enum.of` value plus the type of the same name; header names, lower case. `RequestId` alone does not
 *           make a request edge traffic (the product API gateway and every hop set it too); every other name does. The
 *           check (two keys during
 *           rotation, nonce and age refusal, the server-check order) is stackra-65's guard in this package. The
 *           timestamp, request-id and signature names are this contract's proposal until ADR 0437 lands.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (amendment of 2026-12-09: one correlation id, STA-3949); ADR 0437 (STA-2946 note of 2026-11-30: header-only signing for typed routes; not yet landed: signed and replay-proof edge headers; app-shells 5.1 point 4, 16 point 2); ADR 0294
 *                     (decision 16).
 */
import { Enum, LEGACY_REQUEST_ID_HEADERS, REQUEST_ID_HEADER } from "@stackra/contracts";

/** The signed edge headers. */
export const EdgeHeader = Enum.of({
  /** The tenant id; absent on a platform host. */
  Scope: "x-figentra-tenant",
  /** The product key. */
  Product: "x-figentra-product",
  /** The surface (`console`, `landing`, `till`). */
  Surface: "x-figentra-surface",
  /** The identity realm of the host. */
  Realm: "x-figentra-realm",
  /** The request id the Worker assigned: the request's one correlation id (`x-request-id`). */
  RequestId: REQUEST_ID_HEADER,
  /**
   * The request id under its name until 0.38 (`x-figentra-request-id`): sent beside `RequestId` with the same value and
   * read when `RequestId` is absent, until 0.39.0.
   *
   * @deprecated since 0.38.0; read `RequestId`. Removed in 0.39.0.
   */
  LegacyRequestId: LEGACY_REQUEST_ID_HEADERS[0],
  /** When the Worker signed, Unix seconds. */
  Timestamp: "x-figentra-timestamp",
  /** The HMAC-SHA256 over the `EdgeSignatureInput`, base64url. */
  Signature: "x-figentra-signature",
  /** The public hostname the request reached the edge on; sent and signed only with `HeaderSignature`. */
  Host: "x-figentra-host",
  /**
   * The header-only HMAC-SHA256 over the `EdgeHeaderSignatureInput`, base64url (STA-2946): sent beside `Signature`
   * when the Worker signs typed routes, and accepted only for a typed Encore call, whose guards never see the body.
   */
  HeaderSignature: "x-figentra-header-signature",
});

/** One of the header names above. */
export type EdgeHeader = Enum.Value<typeof EdgeHeader>;
