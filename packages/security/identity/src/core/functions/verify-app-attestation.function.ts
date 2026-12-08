/**
 * Stackra file contract:
 * Purpose: `verifyAppAttestation`: Apple's nine server checks of an App Attest attestation ("Validating apps that
 *          connect to your server"): the `apple-appattest` format; the certificate chain to Apple's App Attestation Root
 *          CA; the nonce in the device certificate equal to SHA-256(authData || SHA-256(challenge)); the key id equal to
 *          the SHA-256 of the certificate's public key; the RP ID hash equal to SHA-256 of the App ID; a counter of 0;
 *          the production AAGUID (the development one only where `allowDevelopment`); and the credential id equal to
 *          the key id.
 * Boundary: pure apart from Web Crypto; the roots are passed in (Apple's in production, a test root in tests). The
 *           challenge is the text the phone hashed (`@expo/app-integrity` hashes the challenge's UTF-8). Answers the
 *           key to store or the failed check's name; never throws on a hostile object.
 * Runtime: isomorphic
 * Governing contract: STA-3682 (lifted from tanel-hq/agentic #172); Apple, "Validating apps that connect to your
 *                     server".
 */

import { decodeBase64 } from "@stackra/support";

import { APP_ATTEST_POLICY } from "#core/constants/app-attest-policy.constant";
import type { AppAttestationResult } from "#core/types/app-attestation-result.type";

import { decodeCbor } from "#core/functions/decode-cbor.function";
import { derNodeChildren } from "#core/functions/der-node-children.function";
import { readDer } from "#core/functions/read-der.function";
import { verifyCertificateChain } from "#core/functions/verify-certificate-chain.function";

/**
 * The SHA-256 digest of `data` (a text as UTF-8). Kept in this file: a shared `sha256` export would clash with
 * `@stackra/fiscal`'s, which identity cannot import.
 */
async function sha256(data: Uint8Array | string): Promise<Uint8Array> {
  // A copy on a plain ArrayBuffer: Web Crypto's types refuse a view that might sit on a SharedArrayBuffer.
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data);
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
}

/** The same bytes, in the same order. */
function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, index) => byte === b[index]);
}

/** The nonce inside the App Attest extension: `SEQUENCE { [1] EXPLICIT OCTET STRING }`; null when it is not that. */
function nonceOf(value: Uint8Array): Uint8Array | null {
  try {
    const tagged = derNodeChildren(readDer(value)).find((child) => child.tag === 0xa1);
    const [octets] = tagged === undefined ? [] : derNodeChildren(tagged);
    return octets?.tag === 0x04 ? octets.content : null;
  } catch {
    return null;
  }
}

/** Checks one attestation of the key `keyId` (base64, as App Attest names it) made for `challenge`. */
export async function verifyAppAttestation(input: {
  readonly attestation: Uint8Array;
  readonly keyId: string;
  readonly challenge: string;
  readonly appId: string;
  readonly roots: readonly Uint8Array[];
  readonly allowDevelopment: boolean;
  readonly now: Date;
}): Promise<AppAttestationResult> {
  const keyId = decodeBase64(input.keyId);
  let decoded: unknown;
  try {
    decoded = decodeCbor(input.attestation);
  } catch {
    return { ok: false, refusal: "malformed" };
  }
  if (keyId === undefined || keyId.length !== 32 || !(decoded instanceof Map)) {
    return { ok: false, refusal: "malformed" };
  }
  const fmt: unknown = decoded.get("fmt");
  const statement: unknown = decoded.get("attStmt");
  const authData: unknown = decoded.get("authData");
  if (fmt !== "apple-appattest") {
    return { ok: false, refusal: "format" };
  }
  const chain: unknown = statement instanceof Map ? statement.get("x5c") : undefined;
  if (
    !(authData instanceof Uint8Array) ||
    authData.length < 55 ||
    !Array.isArray(chain) ||
    !chain.every((entry) => entry instanceof Uint8Array)
  ) {
    return { ok: false, refusal: "malformed" };
  }

  // 1-2: the device certificate leads to Apple's root.
  const device = await verifyCertificateChain(chain as Uint8Array[], input.roots, input.now);
  if (device === null) {
    return { ok: false, refusal: "chain" };
  }

  // 3-4: the nonce binds this authData to the server's challenge.
  const clientDataHash = await sha256(input.challenge);
  const joined = new Uint8Array(authData.length + clientDataHash.length);
  joined.set(authData);
  joined.set(clientDataHash, authData.length);
  const expectedNonce = await sha256(joined);
  const extension = device.extensions.get(APP_ATTEST_POLICY.nonceExtension);
  const nonce = extension === undefined ? null : nonceOf(extension);
  if (nonce === null || !sameBytes(nonce, expectedNonce)) {
    return { ok: false, refusal: "nonce" };
  }

  // 5: the key id is the hash of the certificate's public key (the uncompressed EC point).
  if (!sameBytes(await sha256(device.publicKey), keyId)) {
    return { ok: false, refusal: "key_id" };
  }

  // 6: the key was made for this app.
  if (!sameBytes(authData.subarray(0, 32), await sha256(input.appId))) {
    return { ok: false, refusal: "app_id" };
  }

  // 7: a fresh key has signed nothing yet.
  const counter = new DataView(authData.buffer, authData.byteOffset + 33, 4).getUint32(0);
  if (counter !== 0) {
    return { ok: false, refusal: "counter" };
  }

  // 8: the App Attest environment (the entitlement's `production` for every store and TestFlight build).
  const aaguid = new TextDecoder().decode(authData.subarray(37, 53));
  const environment =
    aaguid === APP_ATTEST_POLICY.productionAaguid
      ? "production"
      : aaguid === APP_ATTEST_POLICY.developmentAaguid && input.allowDevelopment
        ? "development"
        : null;
  if (environment === null) {
    return { ok: false, refusal: "environment" };
  }

  // 9: the credential id is the key id.
  const idLength = new DataView(authData.buffer, authData.byteOffset + 53, 2).getUint16(0);
  if (authData.length < 55 + idLength || !sameBytes(authData.subarray(55, 55 + idLength), keyId)) {
    return { ok: false, refusal: "credential_id" };
  }

  return { ok: true, publicKeyInfo: device.publicKeyInfo, environment };
}
