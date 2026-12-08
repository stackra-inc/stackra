/**
 * Stackra file contract:
 * Purpose: `ParsedCertificate`, the parts of an X.509 certificate the App Attest check reads: what its signature
 *          covers, the signature and its algorithm, the issuer and subject names, the validity, the public key and the
 *          extensions by identifier.
 * Boundary: a type only; names are kept as their DER bytes and compared byte for byte.
 * Runtime: isomorphic
 * Governing contract: STA-3682 (lifted from tanel-hq/agentic #172); Apple, "Validating apps that connect to your
 *                     server".
 */

/** An X.509 certificate's parts, as `parseCertificate` reads them. */
export interface ParsedCertificate {
  /** The whole certificate, DER. */
  readonly raw: Uint8Array;
  /** The DER `tbsCertificate`: what the issuer signed. */
  readonly signed: Uint8Array;
  /** The signature algorithm's identifier, for example "1.2.840.10045.4.3.2" (ECDSA with SHA-256). */
  readonly signatureAlgorithm: string;
  /** The signature, as the BIT STRING holds it (DER `ECDSA-Sig-Value` for an EC key). */
  readonly signature: Uint8Array;
  /** The issuer's distinguished name, DER. */
  readonly issuer: Uint8Array;
  /** The subject's distinguished name, DER. */
  readonly subject: Uint8Array;
  /** Not valid before this moment. */
  readonly notBefore: Date;
  /** Not valid after this moment. */
  readonly notAfter: Date;
  /** The DER `SubjectPublicKeyInfo`, as Web Crypto imports it ("spki"). */
  readonly publicKeyInfo: Uint8Array;
  /** The named curve's identifier of an EC key, or null for another kind of key. */
  readonly curve: string | null;
  /** The public key's bits (the uncompressed EC point for an EC key). */
  readonly publicKey: Uint8Array;
  /** The extensions' values (the OCTET STRING contents) by identifier. */
  readonly extensions: ReadonlyMap<string, Uint8Array>;
}
