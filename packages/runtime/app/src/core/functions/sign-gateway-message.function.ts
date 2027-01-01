/**
 * Stackra file contract:
 * Purpose: `signGatewayMessage`, the one place the bytes of a product API gateway signature are fixed (STA-3827): the
 *          HMAC-SHA256, base64url, of the `GatewaySignatureInput` fields joined by newlines in a fixed order: the label,
 *          the timestamp, the nonce, the method (upper case), the path and the payload. The gateway signs a forwarded
 *          call's verified caller and its admission requests with it, and a service recomputes it to check them.
 * Boundary: a pure function over Web Crypto (`hmacBase64Url`), so it runs in a Worker and in Node alike. The label
 *           comes first, so the two messages never share a MAC, and the payload last, so a newline inside it cannot
 *           shift another field. The secret is never logged.
 * Runtime: isomorphic
 * Governing contract: ADR 0209 (amendment of 2026-12-09); ADR 0437 (decision 4: the edge signing keys); STA-3827.
 */
import type { GatewaySignatureInput } from "#contracts/types/gateway-signature-input.type";
import { hmacBase64Url } from "#core/functions/hmac-base64url.function";

/**
 * The base64url HMAC-SHA256 of `input` under `secret`.
 *
 * @example
 * headers.set(GatewayHeader.Signature, await signGatewayMessage(input, secret));
 */
export async function signGatewayMessage(
  input: GatewaySignatureInput,
  secret: string,
): Promise<string> {
  const bytes = [
    input.label,
    String(input.timestamp),
    input.nonce,
    input.method.toUpperCase(),
    input.path,
    input.payload,
  ].join("\n");
  return hmacBase64Url(bytes, secret);
}
