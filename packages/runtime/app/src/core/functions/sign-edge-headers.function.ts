/**
 * Stackra file contract:
 * Purpose: `signEdgeHeaders`, the one place the bytes of a header-only edge signature are fixed (STA-2946): the
 *          HMAC-SHA256, base64url, of the label `EDGE_HEADERS_V1` and the `EdgeHeaderSignatureInput` fields joined by
 *          newlines in a fixed order. The edge Worker signs typed routes with it and the API's edge-header guard
 *          recomputes it for a typed Encore call, whose guards never see the body.
 * Boundary: a pure function over Web Crypto, so it runs in a Worker and in Node alike. Field order: the label, scope
 *           (empty on a platform host), product, surface, realm, host (lower case), request id, timestamp, method
 *           (upper case), path. The leading label keeps a header-only signature from ever matching a body signature
 *           (`signEdgeRequest`) over the same fields. Header values cannot hold a newline, so the join is
 *           unambiguous. The secret is never logged.
 * Runtime: isomorphic
 * Governing contract: ADR 0437 (decision 4; STA-2946 note of 2026-11-30: typed routes sign method, path, host, the
 *                     tenant hint, a timestamp and a nonce; raw routes keep the body hash).
 */
import type { EdgeHeaderSignatureInput } from "#contracts/types/edge-header-signature-input.type";
import { hmacBase64Url } from "#core/functions/hmac-base64url.function";

/** The first line of the signed bytes: which scheme they are, so the two schemes never share a MAC. */
const EDGE_HEADERS_V1 = "stackra-edge-headers-v1";

/**
 * The base64url HMAC-SHA256 of `input`, header-only, under `secret`.
 *
 * @example
 * headers.set(EdgeHeader.HeaderSignature, await signEdgeHeaders(input, secret));
 */
export async function signEdgeHeaders(
  input: EdgeHeaderSignatureInput,
  secret: string,
): Promise<string> {
  const bytes = [
    EDGE_HEADERS_V1,
    input.scope ?? "",
    input.product,
    input.surface,
    input.realm,
    input.host.toLowerCase(),
    input.requestId,
    String(input.timestamp),
    input.method.toUpperCase(),
    input.path,
  ].join("\n");
  return hmacBase64Url(bytes, secret);
}
