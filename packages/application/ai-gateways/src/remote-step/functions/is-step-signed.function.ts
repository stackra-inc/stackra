/**
 * Stackra file contract:
 * Purpose: `isStepSigned(key, signing, signature, now)`, whether a remote step message is genuine: its time is within
 *          the clock skew and its signature verifies over the canonical string of `signing` (in constant time,
 *          through Web Crypto).
 * Boundary: Web Crypto only; answers a boolean, never why.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29).
 */
import { REMOTE_STEP_WIRE } from "#remote-step/constants/remote-step-wire.constant";
import { stepSignature } from "#remote-step/functions/step-signature.function";
import type { StepSigning } from "#remote-step/types/step-signing.type";

/**
 * Whether the message verifies.
 *
 * @example
 * if (!(await isStepSigned(key, signing, response.headers.get("x-step-signature"), Date.now()))) refuse();
 */
export async function isStepSigned(
  key: CryptoKey,
  signing: StepSigning,
  signature: string | null,
  now: number,
): Promise<boolean> {
  if (signature === null || !/^[\da-f]{64}$/.test(signature) || !/^\d{1,12}$/.test(signing.time))
    return false;
  if (Math.abs(now / 1000 - Number(signing.time)) > REMOTE_STEP_WIRE.skewSeconds) return false;
  const expected = await stepSignature(key, signing);
  const mac = new TextEncoder();
  // Compare through HMAC of both values, so the comparison takes the same time whatever differs.
  const probe = await globalThis.crypto.subtle.importKey(
    "raw",
    globalThis.crypto.getRandomValues(new Uint8Array(32)),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
  const left = await globalThis.crypto.subtle.sign("HMAC", probe, mac.encode(expected));
  return globalThis.crypto.subtle.verify("HMAC", probe, left, mac.encode(signature));
}
