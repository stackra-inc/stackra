/**
 * Stackra file contract:
 * Purpose: `pkcs8Of`, the PKCS#8 DER bytes of an RSA private key in PEM, the only private-key form Web Crypto imports:
 *          a PKCS#8 key (`BEGIN PRIVATE KEY`) is decoded as it is, and a PKCS#1 key (`BEGIN RSA PRIVATE KEY`, the form a
 *          ZITADEL service account key file holds) is wrapped in a PKCS#8 `PrivateKeyInfo` with the `rsaEncryption`
 *          algorithm, which is the same key.
 * Boundary: pure, over the text only: it checks the PEM armour and the base64, never the key itself (Web Crypto's
 *           `importKey` does that and refuses a key that is not one). It answers `undefined` for anything else, and
 *           never echoes the text in an error, so a key never reaches a log.
 * Runtime: isomorphic
 * Governing contract: RFC 5208 (PKCS#8 `PrivateKeyInfo`); RFC 8017 (appendix A.1.2, `RSAPrivateKey`); RFC 7468 (PEM);
 *                     ADR 0209 (decision 3); STA-3567.
 */
import { decodeBase64 } from "@stackra/support";

/** The armour of each form this function reads. */
const PEM = /^-----BEGIN (RSA )?PRIVATE KEY-----([A-Za-z0-9+/=\s]+)-----END \1?PRIVATE KEY-----$/;

/** `AlgorithmIdentifier { rsaEncryption (1.2.840.113549.1.1.1), NULL }`, DER. */
const RSA_ENCRYPTION = [
  0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00,
];

/** `INTEGER 0`, DER: the PKCS#8 version. */
const VERSION = [0x02, 0x01, 0x00];

/** A DER length: one byte below 128, else the byte count (with the high bit set) and the bytes, big-endian. */
function lengthOf(length: number): number[] {
  if (length < 0x80) return [length];
  const bytes: number[] = [];
  for (let rest = length; rest > 0; rest = Math.floor(rest / 256)) bytes.unshift(rest % 256);
  return [0x80 | bytes.length, ...bytes];
}

/** A DER element: its tag, its length and its content. */
const element = (tag: number, content: readonly number[] | Uint8Array): number[] => [
  tag,
  ...lengthOf(content.length),
  ...content,
];

/**
 * The PKCS#8 DER bytes of the RSA private key `pem` holds.
 *
 * @param pem - a PEM private key, PKCS#1 or PKCS#8, with or without surrounding whitespace.
 * @returns the PKCS#8 bytes to import, or `undefined` when `pem` is neither form.
 * @example
 * const der = pkcs8Of(keyFile.key); // a ZITADEL key file's `BEGIN RSA PRIVATE KEY`
 * if (der !== undefined) await crypto.subtle.importKey("pkcs8", der, RS256, false, ["sign"]);
 */
export function pkcs8Of(pem: string): Uint8Array<ArrayBuffer> | undefined {
  const match = PEM.exec(pem.trim());
  if (match === null) return undefined;
  const der = decodeBase64(match[2] ?? "");
  if (der === undefined || der.length === 0) return undefined;
  if (match[1] === undefined) return der;
  return Uint8Array.from(element(0x30, [...VERSION, ...RSA_ENCRYPTION, ...element(0x04, der)]));
}
