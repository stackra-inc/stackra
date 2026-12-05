/**
 * Stackra file contract:
 * Purpose: `isStepSigned(key, headers, body, now)`, whether a remote step message is genuine: its signature verifies
 *          over `<time>.<body>` with `key` (in constant time, through Web Crypto) and its time is within the allowed
 *          clock skew.
 * Boundary: Web Crypto only; answers a boolean, never why.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29).
 */
import { REMOTE_STEP_WIRE } from "#remote-step/constants/remote-step-wire.constant";

/**
 * Whether the message verifies.
 *
 * @example
 * if (!(await isStepSigned(key, response.headers, body, Date.now()))) throw gatewayFailure("bad_signature");
 */
export async function isStepSigned(
  key: CryptoKey,
  headers: Headers,
  body: string,
  now: number,
): Promise<boolean> {
  const time = headers.get(REMOTE_STEP_WIRE.timeHeader) ?? "";
  const signature = headers.get(REMOTE_STEP_WIRE.signatureHeader) ?? "";
  if (!/^\d{1,12}$/.test(time) || !/^[\da-f]{64}$/.test(signature)) return false;
  if (Math.abs(now / 1000 - Number(time)) > REMOTE_STEP_WIRE.skewSeconds) return false;
  const bytes = Uint8Array.from(signature.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16));
  return globalThis.crypto.subtle.verify(
    "HMAC",
    key,
    bytes,
    new TextEncoder().encode(`${time}.${body}`),
  );
}
