/**
 * Stackra file contract:
 * Purpose: `Certificate`: the parts of an X.509 certificate the provenance check reads (`parseCertificate`, STA-3976 F2).
 * Boundary: types only.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 9, amendment 2026-12-09).
 */

/** The parts of a certificate the provenance check reads. */
export interface Certificate {
  /** The whole certificate DER. */
  readonly der: Uint8Array;
  /** The TBSCertificate bytes, header included: what the issuer signed. */
  readonly tbs: Uint8Array;
  /** The outer signature algorithm OID, e.g. ecdsa-with-SHA384. */
  readonly signatureAlgorithm: string;
  /** The signature value (the BIT STRING's bytes, a DER ECDSA signature). */
  readonly signature: Uint8Array;
  /** The issuer Name DER. */
  readonly issuer: Uint8Array;
  /** The subject Name DER. */
  readonly subject: Uint8Array;
  /** notBefore, in milliseconds. */
  readonly notBefore: number;
  /** notAfter, in milliseconds. */
  readonly notAfter: number;
  /** The SubjectPublicKeyInfo DER. */
  readonly spki: Uint8Array;
  /** The public key's named curve, or null when it is not an ECDSA P-256 or P-384 key. */
  readonly curve: "P-256" | "P-384" | null;
  /** Every uniformResourceIdentifier of the subjectAltName extension. */
  readonly sanUris: readonly string[];
  /** The value (the OCTET STRING's contents) of every extension, by OID. */
  readonly extensions: ReadonlyMap<string, Uint8Array>;
}
