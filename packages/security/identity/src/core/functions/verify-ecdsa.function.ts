/**
 * Stackra file contract:
 * Purpose: `verifyEcdsa`: whether a DER ECDSA signature over `data` was made with the key of a DER
 *          SubjectPublicKeyInfo on a named curve, with the given hash.
 * Boundary: Web Crypto only; answers false for a key, curve or signature it cannot use, never throws.
 * Runtime: isomorphic
 * Governing contract: STA-3682 (lifted from tanel-hq/agentic #172); Apple, "Validating apps that connect to your
 *                     server".
 */

import { CERTIFICATE_ALGORITHMS } from "#core/constants/certificate-algorithms.constant";

import { ecdsaSignatureToRaw } from "#core/functions/ecdsa-signature-to-raw.function";

/** True when `signature` (DER) over `data` verifies with `publicKeyInfo` on `curve` hashed with `hash`. */
export async function verifyEcdsa(input: {
  readonly publicKeyInfo: Uint8Array;
  readonly curve: string | null;
  readonly hash: "SHA-256" | "SHA-384";
  readonly signature: Uint8Array;
  readonly data: Uint8Array;
}): Promise<boolean> {
  const curve = input.curve === null ? undefined : CERTIFICATE_ALGORITHMS.curves.get(input.curve);
  if (curve === undefined) {
    return false;
  }
  try {
    // Copies onto a plain ArrayBuffer: Web Crypto's types refuse a view that might sit on a SharedArrayBuffer.
    const key = await crypto.subtle.importKey(
      "spki",
      new Uint8Array(input.publicKeyInfo),
      { name: "ECDSA", namedCurve: curve.name },
      false,
      ["verify"],
    );
    return await crypto.subtle.verify(
      { name: "ECDSA", hash: input.hash },
      key,
      new Uint8Array(ecdsaSignatureToRaw(input.signature, curve.size)),
      new Uint8Array(input.data),
    );
  } catch {
    return false;
  }
}
