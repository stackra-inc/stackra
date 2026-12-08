/**
 * Stackra file contract:
 * Purpose: `verifyAppAssertion`: Apple's server checks of an App Attest assertion: the signature by the attested key
 *          over SHA-256(authenticatorData || SHA-256(clientData)), the RP ID hash equal to SHA-256 of the App ID, and a
 *          counter above the one last stored (so an assertion works once).
 * Boundary: pure apart from Web Crypto; `clientData` is the text the phone hashed (the challenge bound to the request,
 *           `deviceProofPayload`). Answers the new counter for the caller to store, or the failed check's name; never
 *           throws on a hostile object.
 * Runtime: isomorphic
 * Governing contract: STA-3682 (lifted from tanel-hq/agentic #172); Apple, "Validating apps that connect to your
 *                     server".
 */

import type { AppAssertionResult } from "#core/types/app-assertion-result.type";

import { decodeCbor } from "#core/functions/decode-cbor.function";
import { sha256 } from "#core/functions/sha256.function";
import { verifyEcdsa } from "#core/functions/verify-ecdsa.function";

/** The named curve of every App Attest key (P-256). */
const p256 = "1.2.840.10045.3.1.7";

/** The same bytes, in the same order. */
function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, index) => byte === b[index]);
}

/** Checks one assertion by the key `publicKeyInfo` over `clientData`, against the counter last stored. */
export async function verifyAppAssertion(input: {
  readonly assertion: Uint8Array;
  readonly clientData: string;
  readonly publicKeyInfo: Uint8Array;
  readonly previousCounter: number;
  readonly appId: string;
}): Promise<AppAssertionResult> {
  let decoded: unknown;
  try {
    decoded = decodeCbor(input.assertion);
  } catch {
    return { ok: false, refusal: "malformed" };
  }
  if (!(decoded instanceof Map)) {
    return { ok: false, refusal: "malformed" };
  }
  const signature: unknown = decoded.get("signature");
  const authenticatorData: unknown = decoded.get("authenticatorData");
  if (
    !(signature instanceof Uint8Array) ||
    !(authenticatorData instanceof Uint8Array) ||
    authenticatorData.length < 37
  ) {
    return { ok: false, refusal: "malformed" };
  }
  const clientDataHash = await sha256(input.clientData);
  const joined = new Uint8Array(authenticatorData.length + clientDataHash.length);
  joined.set(authenticatorData);
  joined.set(clientDataHash, authenticatorData.length);
  // The key signs the nonce with ECDSA over SHA-256, so the nonce is the signed data.
  const nonce = await sha256(joined);
  const signed = await verifyEcdsa({
    publicKeyInfo: input.publicKeyInfo,
    // App Attest keys are always P-256.
    curve: p256,
    hash: "SHA-256",
    signature,
    data: nonce,
  });
  if (!signed) {
    return { ok: false, refusal: "signature" };
  }
  if (!sameBytes(authenticatorData.subarray(0, 32), await sha256(input.appId))) {
    return { ok: false, refusal: "app_id" };
  }
  const counter = new DataView(
    authenticatorData.buffer,
    authenticatorData.byteOffset + 33,
    4,
  ).getUint32(0);
  if (counter <= input.previousCounter) {
    return { ok: false, refusal: "counter" };
  }
  return { ok: true, counter };
}
