/**
 * Stackra file contract:
 * Purpose: `isCertificateAuthority`: whether a certificate's basic constraints say it is a CA, the only kind that may
 *          sign another certificate in the chain.
 * Boundary: pure; a certificate without the extension, or one that does not parse, is not a CA.
 * Runtime: isomorphic
 * Governing contract: STA-3682 (lifted from tanel-hq/agentic #172); Apple, "Validating apps that connect to your
 *                     server".
 */

import { CERTIFICATE_ALGORITHMS } from "#core/constants/certificate-algorithms.constant";
import type { ParsedCertificate } from "#core/types/parsed-certificate.type";

import { derNodeChildren } from "#core/functions/der-node-children.function";
import { readDer } from "#core/functions/read-der.function";

/** True when `certificate` carries `BasicConstraints { cA TRUE }`. */
export function isCertificateAuthority(certificate: ParsedCertificate): boolean {
  const value = certificate.extensions.get(CERTIFICATE_ALGORITHMS.basicConstraints);
  if (value === undefined) {
    return false;
  }
  try {
    const [first] = derNodeChildren(readDer(value));
    // `cA` is the optional leading BOOLEAN; DER writes TRUE as 0xff and leaves a FALSE default out.
    return first?.tag === 0x01 && first.content.length === 1 && first.content[0] === 0xff;
  } catch {
    return false;
  }
}
