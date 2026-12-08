/**
 * Stackra file contract:
 * Purpose: `parseCertificate`: reads the parts of a DER X.509 certificate the App Attest check needs (RFC 5280
 *          section 4.1): what is signed, the signature, the names, the validity, the public key and the extensions.
 * Boundary: pure; reads, never trusts: a parsed certificate means nothing until `verifyCertificateChain` checked it.
 *           Throws on a certificate that does not have the RFC's shape.
 * Runtime: isomorphic
 * Governing contract: STA-3682 (lifted from tanel-hq/agentic #172); Apple, "Validating apps that connect to your
 *                     server".
 */

import type { DerNode } from "#core/types/der-node.type";
import type { ParsedCertificate } from "#core/types/parsed-certificate.type";

import { decodeObjectIdentifier } from "#core/functions/decode-object-identifier.function";
import { derNodeChildren } from "#core/functions/der-node-children.function";
import { readDer } from "#core/functions/read-der.function";

const sequence = 0x30;
const objectIdentifier = 0x06;
const bitString = 0x03;
const octetString = 0x04;
const boolean = 0x01;
const utcTime = 0x17;
const generalizedTime = 0x18;
const versionTag = 0xa0;
const extensionsTag = 0xa3;

/** The child at `index`, which must carry `tag`. */
function childOf(children: readonly DerNode[], index: number, tag: number): DerNode {
  const child = children[index];
  if (child === undefined || child.tag !== tag) {
    throw new Error("certificate_shape");
  }
  return child;
}

/** A BIT STRING's bits; certificates only use whole octets, so the unused-bits octet must be zero. */
function bitsOf(node: DerNode): Uint8Array {
  if (node.tag !== bitString || node.content[0] !== 0) {
    throw new Error("certificate_shape");
  }
  return node.content.subarray(1);
}

/** A UTCTime or GeneralizedTime as a moment (both in their `Z` form, as RFC 5280 requires). */
function timeOf(node: DerNode): Date {
  const text = new TextDecoder().decode(node.content);
  const match =
    node.tag === utcTime
      ? /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/.exec(text)
      : node.tag === generalizedTime
        ? /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/.exec(text)
        : null;
  if (match === null) {
    throw new Error("certificate_time");
  }
  const [, year, month, day, hour, minute, second] = match.map(Number) as number[];
  // RFC 5280: a two-digit year of 50 or more is 19xx, below 50 is 20xx.
  const fullYear =
    node.tag === utcTime ? ((year ?? 0) >= 50 ? 1900 : 2000) + (year ?? 0) : (year ?? 0);
  return new Date(
    Date.UTC(fullYear, (month ?? 1) - 1, day ?? 1, hour ?? 0, minute ?? 0, second ?? 0),
  );
}

/** Each extension's value (the OCTET STRING's content) by identifier. */
function extensionsOf(node: DerNode | undefined): Map<string, Uint8Array> {
  const extensions = new Map<string, Uint8Array>();
  if (node === undefined) {
    return extensions;
  }
  const [list] = derNodeChildren(node);
  if (list === undefined || list.tag !== sequence) {
    throw new Error("certificate_shape");
  }
  for (const extension of derNodeChildren(list)) {
    const parts = derNodeChildren(extension);
    const id = childOf(parts, 0, objectIdentifier);
    // The optional `critical` BOOLEAN sits between the identifier and the value.
    const value = parts[1]?.tag === boolean ? parts[2] : parts[1];
    if (value === undefined || value.tag !== octetString) {
      throw new Error("certificate_shape");
    }
    extensions.set(decodeObjectIdentifier(id.content), value.content);
  }
  return extensions;
}

/** The parts of the DER certificate `der`; throws when it is not a certificate. */
export function parseCertificate(der: Uint8Array): ParsedCertificate {
  const certificate = readDer(der);
  if (certificate.tag !== sequence || certificate.raw.length !== der.length) {
    throw new Error("certificate_shape");
  }
  const [tbs, algorithm, signature] = derNodeChildren(certificate);
  if (tbs?.tag !== sequence || algorithm?.tag !== sequence || signature === undefined) {
    throw new Error("certificate_shape");
  }
  const fields = derNodeChildren(tbs);
  // The version is an optional explicit [0]; every later field moves by one when it is there.
  const shift = fields[0]?.tag === versionTag ? 1 : 0;
  const issuer = childOf(fields, 2 + shift, sequence);
  const validity = derNodeChildren(childOf(fields, 3 + shift, sequence));
  const subject = childOf(fields, 4 + shift, sequence);
  const keyInfo = childOf(fields, 5 + shift, sequence);
  const [keyAlgorithm, keyBits] = derNodeChildren(keyInfo);
  if (keyAlgorithm?.tag !== sequence || keyBits === undefined) {
    throw new Error("certificate_shape");
  }
  const keyAlgorithmParts = derNodeChildren(keyAlgorithm);
  const curveNode = keyAlgorithmParts[1];
  const [notBefore, notAfter] = validity;
  if (notBefore === undefined || notAfter === undefined) {
    throw new Error("certificate_shape");
  }
  return {
    raw: certificate.raw,
    signed: tbs.raw,
    signatureAlgorithm: decodeObjectIdentifier(
      childOf(derNodeChildren(algorithm), 0, objectIdentifier).content,
    ),
    signature: bitsOf(signature),
    issuer: issuer.raw,
    subject: subject.raw,
    notBefore: timeOf(notBefore),
    notAfter: timeOf(notAfter),
    publicKeyInfo: keyInfo.raw,
    curve: curveNode?.tag === objectIdentifier ? decodeObjectIdentifier(curveNode.content) : null,
    publicKey: bitsOf(keyBits),
    extensions: extensionsOf(fields.find((field) => field.tag === extensionsTag)),
  };
}
