/**
 * Stackra file contract:
 * Purpose: `createAppAttestDevice`, a made-up App Attest world for the tests: a test root CA and intermediate (P-384)
 *          standing in for Apple's, and one "iPhone" with a P-256 key that can attest itself for a challenge and sign
 *          assertions with a counter, exactly as the App Attest documents describe the objects. Every key is generated
 *          per run; no real device or Apple data is used.
 * Boundary: test support only; never shipped. `attest` and `assert` take overrides so a test can break one check.
 * Runtime: node
 * Governing contract: STA-3682 (lifted from tanel-hq/agentic #172); Apple, "Validating apps that connect to your
 *                     server".
 */

import { APP_ATTEST_POLICY } from "#core/constants/app-attest-policy.constant";

import { createTestCertificate } from "#core/drivers/__tests__/support/create-test-certificate.function";
import { encodeCbor } from "#core/drivers/__tests__/support/encode-cbor.function";

/** SHA-256 of bytes or a text's UTF-8. */
async function sha256(data: Uint8Array | string): Promise<Uint8Array> {
  // A copy on a plain ArrayBuffer: Web Crypto's types refuse a view that might sit on a SharedArrayBuffer.
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data);
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
}

/** The joined bytes. */
function join(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** Standard base64. */
function base64(bytes: Uint8Array): string {
  return btoa(String.fromCodePoint(...bytes));
}

/** A counter as four big-endian octets. */
function counterBytes(counter: number): Uint8Array {
  const out = new Uint8Array(4);
  new DataView(out.buffer).setUint32(0, counter);
  return out;
}

/** An unsigned DER INTEGER from big-endian bytes. */
function int(bytes: Uint8Array): Uint8Array {
  let digits = bytes;
  while (digits.length > 1 && digits[0] === 0 && ((digits[1] ?? 0) & 0x80) === 0) {
    digits = digits.subarray(1);
  }
  const body = ((digits[0] ?? 0) & 0x80) !== 0 ? Uint8Array.of(0, ...digits) : digits;
  return Uint8Array.of(0x02, body.length, ...body);
}

/** A fresh exportable ECDSA key pair on `namedCurve`. */
function ec(namedCurve: "P-256" | "P-384"): Promise<CryptoKeyPair> {
  return crypto.subtle.generateKey({ name: "ECDSA", namedCurve }, true, [
    "sign",
    "verify",
  ]) as Promise<CryptoKeyPair>;
}

/** A raw `r || s` signature as DER. */
function toDer(raw: Uint8Array): Uint8Array {
  const body = join(int(raw.subarray(0, 32)), int(raw.subarray(32)));
  return Uint8Array.of(0x30, body.length, ...body);
}

/** A test App Attest world: its root (DER), the device's key id, and the device's two operations. */
export async function createAppAttestDevice(now: Date) {
  const rootKeys = await ec("P-384");
  const caKeys = await ec("P-384");
  const deviceKeys = await ec("P-256");
  const day = 86_400_000;
  const notBefore = new Date(now.getTime() - day);
  const notAfter = new Date(now.getTime() + 365 * day);
  const root = await createTestCertificate({
    subject: "Test App Attestation Root CA",
    issuer: "Test App Attestation Root CA",
    publicKey: rootKeys.publicKey,
    issuerKey: rootKeys.privateKey,
    issuerCurve: "P-384",
    isCa: true,
    notBefore,
    notAfter,
  });
  const intermediate = await createTestCertificate({
    subject: "Test App Attestation CA 1",
    issuer: "Test App Attestation Root CA",
    publicKey: caKeys.publicKey,
    issuerKey: rootKeys.privateKey,
    issuerCurve: "P-384",
    isCa: true,
    notBefore,
    notAfter,
  });
  const point = new Uint8Array(
    (await crypto.subtle.exportKey("raw", deviceKeys.publicKey)) as ArrayBuffer,
  );
  const keyIdBytes = await sha256(point);
  const keyId = base64(keyIdBytes);

  return {
    /** The test root, DER: the trust anchor the tests pass instead of Apple's. */
    root,
    /** The device key's id, base64, as App Attest names it. */
    keyId,
    /** The attestation (base64) of the device key for `challenge`, with optional breakage. */
    attest: async (
      challenge: string,
      overrides: {
        readonly appId?: string;
        readonly counter?: number;
        readonly aaguid?: string;
        readonly nonceChallenge?: string;
        readonly credentialId?: Uint8Array;
        readonly validUntil?: Date;
      } = {},
    ): Promise<string> => {
      const credentialId = overrides.credentialId ?? keyIdBytes;
      const authData = join(
        await sha256(overrides.appId ?? APP_ATTEST_POLICY.appleAppId),
        Uint8Array.of(0x40),
        counterBytes(overrides.counter ?? 0),
        new TextEncoder().encode(overrides.aaguid ?? APP_ATTEST_POLICY.productionAaguid),
        Uint8Array.of(credentialId.length >> 8, credentialId.length & 0xff),
        credentialId,
        // The COSE key would follow; the check reads the key from the certificate instead.
        Uint8Array.of(0xa0),
      );
      const nonce = await sha256(
        join(authData, await sha256(overrides.nonceChallenge ?? challenge)),
      );
      const leaf = await createTestCertificate({
        subject: keyId,
        issuer: "Test App Attestation CA 1",
        publicKey: deviceKeys.publicKey,
        issuerKey: caKeys.privateKey,
        issuerCurve: "P-384",
        isCa: false,
        notBefore,
        notAfter: overrides.validUntil ?? notAfter,
        nonce,
      });
      return base64(
        encodeCbor({
          fmt: "apple-appattest",
          attStmt: { x5c: [leaf, intermediate], receipt: Uint8Array.of(1, 2, 3) },
          authData,
        }),
      );
    },
    /** An assertion (base64) over `clientData` with `counter`, with optional breakage. */
    assert: async (
      clientData: string,
      counter: number,
      overrides: { readonly appId?: string } = {},
    ): Promise<string> => {
      const authenticatorData = join(
        await sha256(overrides.appId ?? APP_ATTEST_POLICY.appleAppId),
        Uint8Array.of(0),
        counterBytes(counter),
      );
      const nonce = await sha256(join(authenticatorData, await sha256(clientData)));
      const signature = new Uint8Array(
        await crypto.subtle.sign(
          { name: "ECDSA", hash: "SHA-256" },
          deviceKeys.privateKey,
          new Uint8Array(nonce),
        ),
      );
      return base64(encodeCbor({ signature: toDer(signature), authenticatorData }));
    },
  };
}
