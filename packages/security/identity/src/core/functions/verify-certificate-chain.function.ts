/**
 * Stackra file contract:
 * Purpose: `verifyCertificateChain`: whether a chain of DER certificates (the device's certificate first, then each
 *          issuer) leads to one of the trusted roots: every certificate valid at `now`, each issued by the next by name
 *          and by signature, every issuer a CA, and the last issued by a trusted root.
 * Boundary: Web Crypto only, ECDSA on P-256 and P-384 (what Apple's App Attest chain uses); no revocation lookup, so
 *           nothing leaves the Worker. Answers the parsed device certificate, or null when the chain does not hold.
 * Runtime: isomorphic
 * Governing contract: STA-3682 (lifted from tanel-hq/agentic #172); Apple, "Validating apps that connect to your
 *                     server".
 */

import { CERTIFICATE_ALGORITHMS } from "#core/constants/certificate-algorithms.constant";
import type { ParsedCertificate } from "#core/types/parsed-certificate.type";

import { isCertificateAuthority } from "#core/functions/is-certificate-authority.function";
import { parseCertificate } from "#core/functions/parse-certificate.function";
import { verifyEcdsa } from "#core/functions/verify-ecdsa.function";

/** The same bytes, in the same order. */
function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, index) => byte === b[index]);
}

/** Whether `child` names `issuer` as its issuer and carries a valid signature by `issuer`'s key. */
async function isIssuedBy(child: ParsedCertificate, issuer: ParsedCertificate): Promise<boolean> {
  const hash = CERTIFICATE_ALGORITHMS.signatures.get(child.signatureAlgorithm);
  if (hash === undefined || !sameBytes(child.issuer, issuer.subject)) {
    return false;
  }
  if (!isCertificateAuthority(issuer)) {
    return false;
  }
  return verifyEcdsa({
    publicKeyInfo: issuer.publicKeyInfo,
    curve: issuer.curve,
    hash,
    signature: child.signature,
    data: child.signed,
  });
}

/** The device certificate (the chain's first) when `chain` leads to one of `roots` at `now`; null otherwise. */
export async function verifyCertificateChain(
  chain: readonly Uint8Array[],
  roots: readonly Uint8Array[],
  now: Date,
): Promise<ParsedCertificate | null> {
  if (chain.length === 0) {
    return null;
  }
  let certificates: ParsedCertificate[];
  let trusted: ParsedCertificate[];
  try {
    certificates = chain.map((der) => parseCertificate(der));
    trusted = roots.map((der) => parseCertificate(der));
  } catch {
    return null;
  }
  const time = now.getTime();
  const valid = (certificate: ParsedCertificate) =>
    certificate.notBefore.getTime() <= time && time <= certificate.notAfter.getTime();
  if (!certificates.every(valid)) {
    return null;
  }
  for (let index = 0; index + 1 < certificates.length; index += 1) {
    const child = certificates[index];
    const issuer = certificates[index + 1];
    if (child === undefined || issuer === undefined || !(await isIssuedBy(child, issuer))) {
      return null;
    }
  }
  const last = certificates.at(-1);
  if (last === undefined) {
    return null;
  }
  for (const root of trusted) {
    if (valid(root) && (await isIssuedBy(last, root))) {
      return certificates[0] ?? null;
    }
  }
  return null;
}
