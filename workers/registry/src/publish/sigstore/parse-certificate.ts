/**
 * Stackra file contract:
 * Purpose: `parseCertificate`: the fields of an X.509 certificate the provenance check needs: the signed TBS bytes, the
 *          signature algorithm and value, the issuer and subject names (as DER, compared byte for byte), the validity
 *          window, the public key (SPKI DER and its curve), the SAN URIs and the other extensions by OID (STA-3976 F2).
 * Boundary: pure; parses bytes only and decides nothing. Throws `DerError` on a malformed certificate.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 9, amendment 2026-12-09); RFC 5280.
 */
import type { Certificate } from "#src/interfaces/certificate.interface";
import { childrenOf } from "#src/publish/sigstore/children-of";
import { DerError } from "#src/publish/sigstore/der-error";
import { oidOf } from "#src/publish/sigstore/oid-of";
import { readDer } from "#src/publish/sigstore/read-der";
import { timeOf } from "#src/publish/sigstore/time-of";
import { valueOf } from "#src/publish/sigstore/value-of";

/** The named curves the check accepts, by OID. */
const CURVES: Readonly<Record<string, "P-256" | "P-384">> = {
  "1.2.840.10045.3.1.7": "P-256",
  "1.3.132.0.34": "P-384",
};

/** id-ecPublicKey. */
const EC_PUBLIC_KEY = "1.2.840.10045.2.1";

/** subjectAltName. */
const SUBJECT_ALT_NAME = "2.5.29.17";

/**
 * The fields of an X.509 certificate.
 *
 * @example
 * parseCertificate(der).sanUris; // ["https://github.com/o/r/.github/workflows/release.yml@refs/heads/main"]
 */
export function parseCertificate(der: Uint8Array): Certificate {
  const root = readDer(der, 0);
  if (root.tag !== 0x30 || root.end !== der.length)
    throw new DerError("certificate is not one SEQUENCE");
  const [tbsNode, algorithmNode, signatureNode] = childrenOf(der, root);
  if (tbsNode === undefined || algorithmNode === undefined || signatureNode?.tag !== 0x03)
    throw new DerError("certificate is missing a part");
  const fields = childrenOf(der, tbsNode);
  // The version is an optional [0]; every field after it is positional.
  const offset = fields[0]?.tag === 0xa0 ? 1 : 0;
  const issuer = fields[offset + 2];
  const validity = fields[offset + 3];
  const subject = fields[offset + 4];
  const spki = fields[offset + 5];
  if (issuer === undefined || validity === undefined || subject === undefined || spki === undefined)
    throw new DerError("certificate is missing a TBS field");
  const [notBefore, notAfter] = childrenOf(der, validity);
  if (notBefore === undefined || notAfter === undefined)
    throw new DerError("certificate validity is malformed");

  const [keyAlgorithm] = childrenOf(der, spki);
  const [keyType, keyParameters] = keyAlgorithm === undefined ? [] : childrenOf(der, keyAlgorithm);
  const curve =
    keyType !== undefined && oidOf(der, keyType) === EC_PUBLIC_KEY && keyParameters?.tag === 0x06
      ? (CURVES[oidOf(der, keyParameters)] ?? null)
      : null;

  // Extensions are the [3] EXPLICIT SEQUENCE OF Extension after the positional fields.
  const extensions = new Map<string, Uint8Array>();
  const wrapper = fields.slice(offset + 6).find((field) => field.tag === 0xa3);
  if (wrapper !== undefined) {
    const [list] = childrenOf(der, wrapper);
    for (const extension of list === undefined ? [] : childrenOf(der, list)) {
      const parts = childrenOf(der, extension);
      const id = parts[0];
      const value = parts.at(-1);
      if (id === undefined || value?.tag !== 0x04)
        throw new DerError("certificate extension is malformed");
      const oid = oidOf(der, id);
      // RFC 5280 4.2: a certificate must not carry an extension twice; a second copy could hide the first.
      if (extensions.has(oid)) throw new DerError(`certificate repeats extension ${oid}`);
      extensions.set(oid, valueOf(der, value));
    }
  }

  const sanUris: string[] = [];
  const san = extensions.get(SUBJECT_ALT_NAME);
  if (san !== undefined) {
    const names = readDer(san, 0);
    if (names.tag !== 0x30 || names.end !== san.length)
      throw new DerError("subjectAltName is malformed");
    // GeneralName uniformResourceIdentifier is [6] IMPLICIT IA5String: tag 0x86.
    for (const name of childrenOf(san, names))
      if (name.tag === 0x86) sanUris.push(new TextDecoder().decode(valueOf(san, name)));
  }

  const bitString = valueOf(der, signatureNode);
  // The first BIT STRING byte counts the unused bits; a signature always uses whole bytes.
  if (bitString[0] !== 0) throw new DerError("certificate signature has unused bits");
  const [algorithmOid] = childrenOf(der, algorithmNode);
  if (algorithmOid === undefined) throw new DerError("certificate signature algorithm is missing");

  return {
    der,
    tbs: der.subarray(tbsNode.start, tbsNode.end),
    signatureAlgorithm: oidOf(der, algorithmOid),
    signature: bitString.subarray(1),
    issuer: der.subarray(issuer.start, issuer.end),
    subject: der.subarray(subject.start, subject.end),
    notBefore: timeOf(der, notBefore),
    notAfter: timeOf(der, notAfter),
    spki: der.subarray(spki.start, spki.end),
    curve,
    sanUris,
    extensions,
  };
}
