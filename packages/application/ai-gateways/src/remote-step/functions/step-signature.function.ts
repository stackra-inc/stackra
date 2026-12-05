/**
 * Stackra file contract:
 * Purpose: `stepSignature(key, signing)`, the remote step's signature: HMAC SHA-256, hex, of the canonical string
 *          `<label>\n<kid>\n<method>\n<path>\n<time>\n<nonce>\n<sha256(body)>`, so a signature binds the direction,
 *          the key, the route, the time, the request it belongs to and the exact body.
 * Boundary: Web Crypto only (isomorphic); the body is hashed, never logged.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29).
 */
import type { StepSigning } from "#remote-step/types/step-signing.type";

/** Hex of `bytes`. */
const hex = (bytes: ArrayBuffer): string =>
  [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");

/**
 * The hex signature of `signing`.
 *
 * @example
 * const signature = await stepSignature(key, { label, kid, method: "POST", path: "/run", time, nonce, body });
 */
export async function stepSignature(key: CryptoKey, signing: StepSigning): Promise<string> {
  const encoder = new TextEncoder();
  const bodyHash = hex(
    await globalThis.crypto.subtle.digest("SHA-256", encoder.encode(signing.body)),
  );
  const canonical = [
    signing.label,
    signing.kid,
    signing.method,
    signing.path,
    signing.time,
    signing.nonce,
    bodyHash,
  ].join("\n");
  return hex(await globalThis.crypto.subtle.sign("HMAC", key, encoder.encode(canonical)));
}
