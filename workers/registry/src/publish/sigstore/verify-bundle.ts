/**
 * Stackra file contract:
 * Purpose: `verifyBundle`: the cryptographic verification of a Sigstore DSSE bundle (v0.1 to v0.3) against a pinned
 *          trust root, in a Worker (STA-3976 F2). It proves, in order:
 *          1. the signing certificate parses, its SAN URI is exactly the expected workflow identity, and its Fulcio
 *             OIDC-issuer extension (1.3.6.1.4.1.57264.1.8, else the older .1.1) is exactly the expected issuer;
 *          2. a trusted Fulcio authority issued it: the authority's issuing certificate has the leaf's issuer name and
 *             its key verifies the leaf's signature;
 *          3. the leaf key signed the DSSE envelope (the signature is over PAE(payloadType, payload));
 *          4. a trusted Rekor log recorded it: the entry's signed entry timestamp verifies with the log key, the entry
 *             body (kind `dsse` 0.0.1) names this payload hash, this signature and this certificate, and the log time
 *             falls inside the certificate's 10-minute window, the authority's window and the log key's window.
 * Boundary: Web Crypto only. Not checked, with reasons (ADR 0453 amendment 2026-12-09): the Rekor Merkle inclusion
 *           proof and checkpoint (the signed entry timestamp is the log's own signed promise, which is what
 *           sigstore-js accepts for a v1 entry too); the Fulcio certificate's embedded SCTs (certificate transparency);
 *           Rekor v2 entries, which carry no signed entry timestamp and are refused; RFC 3161 timestamps. The pinned
 *           chains are trusted as pinned: the check does not re-verify the intermediate against the root. Returns
 *           a refusal with a reason; never throws for hostile input.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 9, amendment 2026-12-09); Sigstore bundle and DSSE specifications.
 */
import { fromBase64 } from "#src/bytes/from-base64";
import { toBase64 } from "#src/bytes/to-base64";
import { toHex } from "#src/bytes/to-hex";
import type { BundleVerdict } from "#src/interfaces/bundle-verdict.type";
import type { Certificate } from "#src/interfaces/certificate.interface";
import type { ExpectedSigner } from "#src/interfaces/expected-signer.interface";
import type { SigstoreBundle } from "#src/interfaces/sigstore-bundle.interface";
import type { SigstoreTlogEntry } from "#src/interfaces/sigstore-tlog-entry.interface";
import type { SigstoreTrust } from "#src/interfaces/sigstore-trust.interface";
import { DerError } from "#src/publish/sigstore/der-error";
import { parseCertificate } from "#src/publish/sigstore/parse-certificate";
import { readDer } from "#src/publish/sigstore/read-der";
import { valueOf } from "#src/publish/sigstore/value-of";
import { verifyEcdsa } from "#src/publish/sigstore/verify-ecdsa";

/** Fulcio's OIDC issuer extension, a DER UTF8String (current certificates). */
const ISSUER_V2 = "1.3.6.1.4.1.57264.1.8";
/** Fulcio's older OIDC issuer extension, the raw issuer bytes (deprecated, still written). */
const ISSUER_V1 = "1.3.6.1.4.1.57264.1.1";

/** The certificate signature algorithms a Fulcio authority uses, with their digests. */
const SIGNATURE_HASHES: Readonly<Record<string, "SHA-256" | "SHA-384">> = {
  "1.2.840.10045.4.3.2": "SHA-256",
  "1.2.840.10045.4.3.3": "SHA-384",
};

/** The digest a key of each curve signs DSSE envelopes with (Sigstore's key details). */
const CURVE_HASHES = { "P-256": "SHA-256", "P-384": "SHA-384" } as const;

/** The body of a Rekor `dsse` 0.0.1 entry. */
interface DsseEntryBody {
  readonly kind?: unknown;
  readonly apiVersion?: unknown;
  readonly spec?: {
    readonly payloadHash?: { readonly algorithm?: unknown; readonly value?: unknown };
    readonly signatures?: readonly { readonly signature?: unknown; readonly verifier?: unknown }[];
  };
}

const refuse = (reason: string): BundleVerdict => ({ ok: false, reason });

/** Bytes of a base64 field, or null when the field is missing or not base64. */
function bytesOf(value: unknown): Uint8Array | null {
  if (typeof value !== "string" || value === "") return null;
  try {
    return fromBase64(value);
  } catch {
    return null;
  }
}

/** Whether two byte arrays are equal. */
const sameBytes = (a: Uint8Array, b: Uint8Array): boolean =>
  a.length === b.length && a.every((byte, index) => byte === b[index]);

/** The DSSE pre-authentication encoding: what a DSSE signature signs. */
function pae(payloadType: string, payload: Uint8Array): Uint8Array {
  const encoder = new TextEncoder();
  const type = encoder.encode(payloadType);
  const head = encoder.encode(`DSSEv1 ${type.length} ${payloadType} ${payload.length} `);
  const out = new Uint8Array(head.length + payload.length);
  out.set(head);
  out.set(payload, head.length);
  return out;
}

/** The OIDC issuer a Fulcio certificate names, or null. */
function issuerOf(leaf: Certificate): string | null {
  const decoder = new TextDecoder();
  const v2 = leaf.extensions.get(ISSUER_V2);
  if (v2 !== undefined) {
    const node = readDer(v2, 0);
    // UTF8String (0x0c); Fulcio writes nothing else here.
    if (node.tag !== 0x0c || node.end !== v2.length) return null;
    return decoder.decode(valueOf(v2, node));
  }
  const v1 = leaf.extensions.get(ISSUER_V1);
  return v1 === undefined ? null : decoder.decode(v1);
}

/** Whether `at` (ms) falls inside an ISO window whose end may be open. */
const within = (at: number, from: string, to: string | null): boolean =>
  at >= Date.parse(from) && (to === null || at <= Date.parse(to));

/** The DER of a PEM certificate, or null. */
function pemToDer(pem: string): Uint8Array | null {
  const match = /-----BEGIN CERTIFICATE-----([\s\S]+?)-----END CERTIFICATE-----/.exec(pem);
  return match?.[1] === undefined ? null : bytesOf(match[1].replaceAll(/\s+/g, ""));
}

/** Whether a trusted authority issued `leaf` and was issuing at `at`. */
async function chainsToTrust(
  leaf: Certificate,
  trust: SigstoreTrust,
  at: number,
): Promise<boolean> {
  const hash = SIGNATURE_HASHES[leaf.signatureAlgorithm];
  if (hash === undefined) return false;
  for (const authority of trust.certificateAuthorities) {
    if (!within(at, authority.validFrom, authority.validTo)) continue;
    const issuing = bytesOf(authority.certificates[0]);
    if (issuing === null) continue;
    const issuer = parseCertificate(issuing);
    if (issuer.curve === null || !sameBytes(issuer.subject, leaf.issuer)) continue;
    if (await verifyEcdsa(issuer.spki, issuer.curve, hash, leaf.signature, leaf.tbs)) return true;
  }
  return false;
}

/**
 * Checks one transparency-log entry: a trusted log's signed promise over a body that names this envelope, at a time
 * inside every window. Returns a refusal reason, or null when the entry holds.
 */
async function checkEntry(
  entry: SigstoreTlogEntry,
  trust: SigstoreTrust,
  leaf: Certificate,
  payload: Uint8Array,
  signature: Uint8Array,
): Promise<string | null> {
  const log = trust.transparencyLogs.find((candidate) => candidate.logId === entry.logId?.keyId);
  if (log === undefined) return "provenance was not logged by a trusted Rekor log";
  const { integratedTime, logIndex } = entry;
  if (
    typeof integratedTime !== "string" ||
    !/^\d{1,15}$/.test(integratedTime) ||
    typeof logIndex !== "string" ||
    !/^\d{1,15}$/.test(logIndex)
  )
    return "provenance log entry has no time or index";
  const body = bytesOf(entry.canonicalizedBody);
  const promise = bytesOf(entry.inclusionPromise?.signedEntryTimestamp);
  const logKey = bytesOf(log.publicKey);
  const logId = bytesOf(log.logId);
  if (body === null || promise === null || logKey === null || logId === null)
    return "provenance log entry has no signed entry timestamp";

  // The signed entry timestamp signs Rekor's canonical JSON of these four fields, keys sorted, numbers unquoted.
  const signed =
    `{"body":${JSON.stringify(toBase64(new Uint8Array(body)))},"integratedTime":${integratedTime},` +
    `"logID":"${toHex(logId)}","logIndex":${logIndex}}`;
  if (!(await verifyEcdsa(logKey, "P-256", "SHA-256", promise, new TextEncoder().encode(signed))))
    return "provenance log entry's signed entry timestamp does not verify";

  const at = Number(integratedTime) * 1000;
  if (!within(at, log.validFrom, log.validTo))
    return "provenance was logged outside the log key's window";
  if (at < leaf.notBefore || at > leaf.notAfter)
    return "provenance was logged outside its certificate's validity";

  let parsed: DsseEntryBody;
  try {
    parsed = JSON.parse(new TextDecoder().decode(body)) as DsseEntryBody;
  } catch {
    return "provenance log entry body is not JSON";
  }
  if (parsed.kind !== "dsse" || parsed.apiVersion !== "0.0.1")
    return "provenance log entry is not a dsse 0.0.1 entry";
  const digest = toHex(
    new Uint8Array(await crypto.subtle.digest("SHA-256", new Uint8Array(payload))),
  );
  if (parsed.spec?.payloadHash?.algorithm !== "sha256" || parsed.spec.payloadHash.value !== digest)
    return "provenance log entry is for another payload";
  const logged = parsed.spec.signatures ?? [];
  const loggedSignature = bytesOf(logged[0]?.signature);
  const verifier = typeof logged[0]?.verifier === "string" ? bytesOf(logged[0].verifier) : null;
  const loggedCertificate = verifier === null ? null : pemToDer(new TextDecoder().decode(verifier));
  if (
    logged.length !== 1 ||
    loggedSignature === null ||
    loggedCertificate === null ||
    !sameBytes(loggedSignature, signature) ||
    !sameBytes(loggedCertificate, leaf.der)
  )
    return "provenance log entry is for another signature or certificate";
  if (!(await chainsToTrust(leaf, trust, at)))
    return "provenance certificate was not issued by a trusted Fulcio authority";
  return null;
}

/**
 * The cryptographic verification of a Sigstore DSSE bundle.
 *
 * @param bundle - the parsed bundle JSON.
 * @param trust - the pinned trust root (`SIGSTORE_PUBLIC_GOOD` in the Worker).
 * @param expected - the exact certificate identity and OIDC issuer.
 * @example
 * await verifyBundle(parsed, SIGSTORE_PUBLIC_GOOD, { identity, issuer }); // { ok: true, payload }
 */
export async function verifyBundle(
  bundle: SigstoreBundle,
  trust: SigstoreTrust,
  expected: ExpectedSigner,
): Promise<BundleVerdict> {
  const material = bundle.verificationMaterial;
  const der = bytesOf(
    material?.certificate?.rawBytes ?? material?.x509CertificateChain?.certificates?.[0]?.rawBytes,
  );
  if (der === null) return refuse("provenance has no signing certificate");
  let leaf: Certificate;
  try {
    leaf = parseCertificate(der);
  } catch (error) {
    if (error instanceof DerError)
      return refuse(`provenance certificate is malformed: ${error.message}`);
    throw error;
  }
  // Exact matches only: one SAN URI, the publisher's, and the expected issuer.
  if (leaf.sanUris.length !== 1 || leaf.sanUris[0] !== expected.identity)
    return refuse(`provenance was not signed by ${expected.identity}`);
  let issuer: string | null;
  try {
    issuer = issuerOf(leaf);
  } catch {
    issuer = null;
  }
  if (issuer !== expected.issuer)
    return refuse(`provenance certificate was not issued for ${expected.issuer}`);
  if (leaf.curve === null) return refuse("provenance certificate key is not ECDSA P-256 or P-384");

  const envelope = bundle.dsseEnvelope;
  const payload = bytesOf(envelope?.payload);
  const signatures = envelope?.signatures ?? [];
  const signature = bytesOf(signatures[0]?.sig);
  if (
    payload === null ||
    typeof envelope?.payloadType !== "string" ||
    signatures.length !== 1 ||
    signature === null
  )
    return refuse("provenance envelope needs one payload and one signature");
  if (
    !(await verifyEcdsa(
      leaf.spki,
      leaf.curve,
      CURVE_HASHES[leaf.curve],
      signature,
      pae(envelope.payloadType, payload),
    ))
  )
    return refuse("provenance envelope signature does not verify");

  const entries = material?.tlogEntries ?? [];
  if (entries.length === 0) return refuse("provenance has no transparency log entry");
  let reason = "provenance has no transparency log entry";
  for (const entry of entries) {
    const failed = await checkEntry(entry, trust, leaf, payload, signature);
    if (failed === null) return { ok: true, payload };
    reason = failed;
  }
  return refuse(reason);
}
