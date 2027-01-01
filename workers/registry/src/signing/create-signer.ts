/**
 * Stackra file contract:
 * Purpose: `createSigner`: the registry signer of a PKCS#8 PEM key.
 * Boundary: Web Crypto only; the private key comes from the REGISTRY_SIGNING_KEY secret (PKCS#8 PEM) and never leaves
 *           this module. The signing key is imported non-extractable (STA-3976 F7): no code in the isolate, a bug or
 *           an injected dependency included, can export it. The public half comes from the PKCS#8's own `publicKey`
 *           field; a key without one (rare: OpenSSL, Node and Web Crypto all write it) is derived once through a
 *           short-lived extractable copy that is dropped before the signer is returned.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 9, as amended 2026-12-09); npm registry signatures.
 */
import { fromBase64 } from "#src/bytes/from-base64";
import { toBase64 } from "#src/bytes/to-base64";
import type { Bytes } from "#src/interfaces/bytes.type";
import type { RegistryKey } from "#src/interfaces/registry-key.interface";
import type { RetiredKey } from "#src/interfaces/retired-key.interface";
import type { Signer } from "#src/interfaces/signer.interface";
import { keyIdOf } from "#src/signing/key-id-of";
import { p1363ToDer } from "#src/signing/p1363-to-der";
import { publicPointOfPkcs8 } from "#src/signing/public-point-of-pkcs8";

/** npm's key type and scheme for ECDSA P-256. */
const KEY_TYPE = "ecdsa-sha2-nistp256";

/** The DER bytes of a PEM block. */
function pemBody(pem: string): Bytes {
  return fromBase64(pem.replaceAll(/-----(BEGIN|END) [A-Z ]+-----/g, "").replaceAll(/\s+/g, ""));
}

/** npm's curve: ECDSA P-256. */
const ALGORITHM = { name: "ECDSA", namedCurve: "P-256" } as const;

/**
 * The SPKI DER of the key's public half. Read from the PKCS#8 itself when it carries the point; otherwise derived from
 * a short-lived extractable import whose only reference ends with this function.
 */
async function publicSpkiOf(pkcs8: Bytes): Promise<Bytes> {
  const point = publicPointOfPkcs8(pkcs8);
  let publicKey: CryptoKey;
  if (point === null) {
    const transient = await crypto.subtle.importKey("pkcs8", pkcs8, ALGORITHM, true, ["sign"]);
    // The public half: the private JWK without `d` (and without `key_ops`, which says "sign").
    const jwk = await crypto.subtle.exportKey("jwk", transient);
    delete jwk.d;
    delete jwk.key_ops;
    publicKey = await crypto.subtle.importKey("jwk", jwk, ALGORITHM, true, ["verify"]);
  } else {
    publicKey = await crypto.subtle.importKey("raw", point, ALGORITHM, true, ["verify"]);
  }
  return new Uint8Array(await crypto.subtle.exportKey("spki", publicKey));
}

/**
 * The registry signer of a PKCS#8 PEM key.
 *
 * @param pem - the REGISTRY_SIGNING_KEY secret.
 * @param expires - the current key's `expires`, or null.
 * @param retired - rotated keys that stay listed.
 * @example
 * const signer = await createSigner(env.REGISTRY_SIGNING_KEY, null, []);
 * await signer.sign("@stackra/core", "0.1.0", "sha512-…"); // { keyid: "SHA256:…", sig: "MEUCIQ…" }
 */
export async function createSigner(
  pem: string,
  expires: string | null,
  retired: readonly RetiredKey[],
): Promise<Signer> {
  const pkcs8 = pemBody(pem);
  // Non-extractable: `exportKey` on this key throws, so the secret cannot leave Web Crypto (STA-3976 F7).
  const privateKey = await crypto.subtle.importKey("pkcs8", pkcs8, ALGORITHM, false, ["sign"]);
  const spki = await publicSpkiOf(pkcs8);
  const keyid = await keyIdOf(spki);
  const listed: RegistryKey[] = [
    { expires, keyid, keytype: KEY_TYPE, scheme: KEY_TYPE, key: toBase64(spki) },
    ...(await Promise.all(
      retired.map(async (old) => ({
        expires: old.expires,
        keyid: await keyIdOf(fromBase64(old.key)),
        keytype: KEY_TYPE,
        scheme: KEY_TYPE,
        key: old.key,
      })),
    )),
  ];
  return {
    async sign(name, version, integrity) {
      const message = new TextEncoder().encode(`${name}@${version}:${integrity}`);
      const raw = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, privateKey, message);
      return { keyid, sig: toBase64(p1363ToDer(new Uint8Array(raw))) };
    },
    keys: () => listed,
  };
}
