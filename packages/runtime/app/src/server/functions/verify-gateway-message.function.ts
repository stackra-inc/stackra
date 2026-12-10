/**
 * Stackra file contract:
 * Purpose: `verifyGatewayMessage(headers, message, trust)`, the check of one signed message of a product's API gateway
 *          (STA-3827), in the same order as the edge guard's: the timestamp, nonce and signature headers are all there,
 *          the timestamp sits inside the window either side of now, the HMAC (`signGatewayMessage`) matches under one of
 *          the active signing keys (every key is tried, so the time taken never says which one matched), and only then
 *          the nonce is claimed, so unsigned traffic cannot fill the store and a replay is refused.
 * Boundary: answers `true` or `false`; it never throws for a bad message, so its callers answer one generic refusal. A
 *           key source or nonce store that throws rejects (an outage, which fails closed). The nonce is claimed under
 *           the `gateway:` prefix, apart from the edge's request ids, for twice the window. Web Crypto only: it runs in
 *           a Worker and in Node alike. Nothing is logged.
 * Runtime: node
 * Governing contract: ADR 0209 (amendment of 2026-12-09); ADR 0437 (decision 4: two keys, the window, replay refusal);
 *                     STA-3827.
 */
import { GatewayHeader } from "#contracts/enums/gateway-header.enum";
import type { EdgeNonceStore } from "#contracts/ports/edge-nonce-store.port";
import type { EdgeSigningKeys } from "#contracts/ports/edge-signing-keys.port";
import { signGatewayMessage } from "#core/functions/sign-gateway-message.function";

/** A nonce the gateway mints: URL-safe, 16 to 128 characters. */
const NONCE = /^[A-Za-z0-9_-]{16,128}$/;

/** Whether `a` and `b` are equal, in time that depends on their length only. */
function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index += 1)
    difference |= (a.codePointAt(index) ?? 0) ^ (b.codePointAt(index) ?? 0);
  return difference === 0;
}

/**
 * Whether the gateway signed `message` as `headers` say.
 *
 * @param headers - the request's headers: the timestamp, nonce and signature are read from them.
 * @param message - the label, method, path (with the query) and payload the signature must cover.
 * @param trust - the active signing keys, the nonce store and the window in seconds.
 * @example
 * await verifyGatewayMessage(request.headers, { label: GATEWAY_CALL.labels.admit, method: "POST", path, payload: body },
 *   { keys, nonces, maxAge: 60 }); // true
 */
export async function verifyGatewayMessage(
  headers: Headers,
  message: {
    readonly label: string;
    readonly method: string;
    readonly path: string;
    readonly payload: string;
  },
  trust: {
    readonly keys: EdgeSigningKeys;
    readonly nonces: EdgeNonceStore;
    readonly maxAge: number;
  },
): Promise<boolean> {
  const signature = headers.get(GatewayHeader.Signature);
  const nonce = headers.get(GatewayHeader.Nonce);
  const timestamp = Number(headers.get(GatewayHeader.Timestamp) ?? Number.NaN);
  if (signature === null || nonce === null || !NONCE.test(nonce)) return false;
  if (!Number.isInteger(timestamp) || Math.abs(Date.now() / 1000 - timestamp) > trust.maxAge)
    return false;
  let valid = false;
  for (const secret of await trust.keys.active()) {
    const expected = await signGatewayMessage({ ...message, timestamp, nonce }, secret);
    // every key is tried, so the time taken does not say which one matched
    if (sameText(expected, signature)) valid = true;
  }
  if (!valid) return false;
  // twice the window: a timestamp may sit up to maxAge either side of now
  return trust.nonces.claim(`gateway:${nonce}`, trust.maxAge * 2);
}
