/**
 * Stackra file contract:
 * Purpose: `TEST_SIGSTORE`, a test Sigstore instance for the provenance tests (STA-3976 F2): a Fulcio-like CA (ECDSA
 *          P-384, self-signed), a Rekor-like log key (ECDSA P-256) and a `bundle()` that signs a real DSSE bundle the
 *          way npm's provenance does: a 10-minute leaf certificate with the SAN URI and Fulcio issuer extensions, the
 *          DSSE signature over PAE, and a `dsse` 0.0.1 log entry with a signed entry timestamp. Options break one
 *          piece at a time, so each refusal of `verifyBundle` has a test.
 * Boundary: test fixture only; Web Crypto and a small DER writer, no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0453 (decision 9, amendment 2026-12-09).
 */
import { toBase64 } from "#src/bytes/to-base64";
import { toHex } from "#src/bytes/to-hex";
import type { Bytes } from "#src/interfaces/bytes.type";
import type { SigstoreTrust } from "#src/interfaces/sigstore-trust.interface";
import { p1363ToDer } from "#src/signing/p1363-to-der";

/** The GitHub Actions OIDC issuer, as the registry settings name it. */
export const TEST_ISSUER = "https://token.actions.githubusercontent.com";
/** When the test log integrated every entry: the registry fixture's clock (2026-10-27T12:00:00Z). */
export const TEST_LOG_TIME = Date.UTC(2026, 9, 27, 12, 0, 0);

// ---- A small DER writer: enough for certificates, names and extensions. ----

/** One DER element of `tag` around `parts`. */
function der(tag: number, ...parts: readonly Uint8Array[]): Uint8Array {
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const head =
    length < 0x80
      ? [tag, length]
      : length < 0x1_00
        ? [tag, 0x81, length]
        : [tag, 0x82, length >> 8, length & 0xff];
  const out = new Uint8Array(head.length + length);
  out.set(head);
  let at = head.length;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
const sequence = (...parts: readonly Uint8Array[]): Uint8Array => der(0x30, ...parts);
/** UTF-8 bytes backed by a plain ArrayBuffer (what Web Crypto accepts). */
const text = (value: string): Bytes => new Uint8Array(new TextEncoder().encode(value));
const integer = (value: number): Uint8Array => der(0x02, new Uint8Array([value]));
function oid(dotted: string): Uint8Array {
  const [first = 0, second = 0, ...rest] = dotted.split(".").map(Number);
  const bytes = [first * 40 + second];
  for (const arc of rest) {
    const groups = [arc & 0x7f];
    for (let value = Math.floor(arc / 128); value > 0; value = Math.floor(value / 128))
      groups.unshift((value & 0x7f) | 0x80);
    bytes.push(...groups);
  }
  return der(0x06, new Uint8Array(bytes));
}
/** A GeneralizedTime of `ms`. */
function time(ms: number): Uint8Array {
  const iso = new Date(ms).toISOString();
  return der(0x18, text(`${iso.slice(0, 19).replaceAll(/[-:T]/g, "")}Z`));
}
/** A Name with one organisation and one common name. */
const name = (common: string): Uint8Array =>
  sequence(
    der(0x31, sequence(oid("2.5.4.10"), der(0x0c, text("stackra.test")))),
    der(0x31, sequence(oid("2.5.4.3"), der(0x0c, text(common)))),
  );
const extension = (id: string, value: Uint8Array): Uint8Array =>
  sequence(oid(id), der(0x04, value));

const ECDSA_SHA256 = "1.2.840.10045.4.3.2";
const ECDSA_SHA384 = "1.2.840.10045.4.3.3";

/** A certificate signed by `issuerKey`. */
async function certificate(options: {
  readonly issuer: Uint8Array;
  readonly subject: Uint8Array;
  readonly publicKey: CryptoKey;
  readonly issuerKey: CryptoKey;
  readonly issuerHash: "SHA-256" | "SHA-384";
  readonly notBefore: number;
  readonly notAfter: number;
  readonly extensions: readonly Uint8Array[];
}): Promise<Uint8Array> {
  const algorithm = sequence(oid(options.issuerHash === "SHA-384" ? ECDSA_SHA384 : ECDSA_SHA256));
  const spki = new Uint8Array(await crypto.subtle.exportKey("spki", options.publicKey));
  const tbs = sequence(
    der(0xa0, integer(2)),
    integer(7),
    algorithm,
    options.issuer,
    sequence(time(options.notBefore), time(options.notAfter)),
    options.subject,
    spki,
    ...(options.extensions.length === 0 ? [] : [der(0xa3, sequence(...options.extensions))]),
  );
  const raw = await crypto.subtle.sign(
    { name: "ECDSA", hash: options.issuerHash },
    options.issuerKey,
    new Uint8Array(tbs),
  );
  return sequence(tbs, algorithm, der(0x03, new Uint8Array([0]), p1363ToDer(new Uint8Array(raw))));
}

const generate = (curve: "P-256" | "P-384"): Promise<CryptoKeyPair> =>
  crypto.subtle.generateKey({ name: "ECDSA", namedCurve: curve }, true, ["sign", "verify"]);

/** What one `bundle()` call may break, one piece at a time. */
export interface BundleOptions {
  /** The SAN URIs of the leaf (default: the identity alone). */
  readonly sanUris?: readonly string[];
  /** The Fulcio issuer extension's value (default `TEST_ISSUER`), or null for none. */
  readonly issuer?: string | null;
  /** Which issuer extension carries it: `v2` (1.8, UTF8String, default) or `v1` (1.1, raw bytes). */
  readonly issuerExtension?: "v1" | "v2";
  /** Sign the leaf with a CA the trust root does not list. */
  readonly untrustedCa?: boolean;
  /** Sign the entry timestamp with a key the trust root does not list (same log id). */
  readonly untrustedLog?: boolean;
  /** The leaf's validity starts this many ms after the log time (default -60 000). */
  readonly notBeforeOffset?: number;
  /** The log entry names another payload hash. */
  readonly foreignPayloadHash?: boolean;
  /** No transparency log entry at all. */
  readonly noLogEntry?: boolean;
}

/** A test Sigstore instance: its trust root and a bundle signer. */
export interface TestSigstore {
  readonly trust: SigstoreTrust;
  /** A signed bundle (JSON text) of `statement` whose certificate names `identity`. */
  bundle(statement: unknown, identity: string, options?: BundleOptions): Promise<string>;
}

/** Builds a fresh test Sigstore instance: one CA, one log. */
async function createTestSigstore(): Promise<TestSigstore> {
  const ca = await generate("P-384");
  const rogueCa = await generate("P-384");
  const log = await generate("P-256");
  const rogueLog = await generate("P-256");
  const caName = name("test-fulcio");
  const caCertificate = await certificate({
    issuer: caName,
    subject: caName,
    publicKey: ca.publicKey,
    issuerKey: ca.privateKey,
    issuerHash: "SHA-384",
    notBefore: Date.UTC(2026, 0, 1),
    notAfter: Date.UTC(2036, 0, 1),
    extensions: [],
  });
  const logSpki = new Uint8Array(await crypto.subtle.exportKey("spki", log.publicKey));
  const logId = new Uint8Array(await crypto.subtle.digest("SHA-256", logSpki));
  const trust: SigstoreTrust = {
    certificateAuthorities: [
      { certificates: [toBase64(caCertificate)], validFrom: "2026-01-01T00:00:00Z", validTo: null },
    ],
    transparencyLogs: [
      {
        logId: toBase64(logId),
        publicKey: toBase64(logSpki),
        validFrom: "2026-01-01T00:00:00Z",
        validTo: null,
      },
    ],
  };

  return {
    trust,
    async bundle(statement, identity, options = {}) {
      const leaf = await generate("P-256");
      const issuer = options.issuer === undefined ? TEST_ISSUER : options.issuer;
      const uris = options.sanUris ?? [identity];
      const extensions = [
        extension("2.5.29.17", sequence(...uris.map((uri) => der(0x86, text(uri))))),
        ...(issuer === null
          ? []
          : [
              options.issuerExtension === "v1"
                ? extension("1.3.6.1.4.1.57264.1.1", text(issuer))
                : extension("1.3.6.1.4.1.57264.1.8", der(0x0c, text(issuer))),
            ]),
      ];
      const notBefore = TEST_LOG_TIME + (options.notBeforeOffset ?? -60_000);
      const leafCertificate = await certificate({
        issuer: caName,
        subject: new Uint8Array([0x30, 0x00]),
        publicKey: leaf.publicKey,
        issuerKey: options.untrustedCa === true ? rogueCa.privateKey : ca.privateKey,
        issuerHash: "SHA-384",
        notBefore,
        notAfter: notBefore + 600_000,
        extensions,
      });

      const payloadType = "application/vnd.in-toto+json";
      const payload = text(JSON.stringify(statement));
      const pae = new Uint8Array([
        ...text(`DSSEv1 ${payloadType.length} ${payloadType} ${payload.length} `),
        ...payload,
      ]);
      const signature = p1363ToDer(
        new Uint8Array(
          await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, leaf.privateKey, pae),
        ),
      );

      const pem = `-----BEGIN CERTIFICATE-----\n${toBase64(leafCertificate)}\n-----END CERTIFICATE-----\n`;
      const payloadHash = toHex(
        new Uint8Array(
          await crypto.subtle.digest(
            "SHA-256",
            options.foreignPayloadHash === true ? text("other") : payload,
          ),
        ),
      );
      const body = toBase64(
        text(
          JSON.stringify({
            apiVersion: "0.0.1",
            kind: "dsse",
            spec: {
              envelopeHash: { algorithm: "sha256", value: "0".repeat(64) },
              payloadHash: { algorithm: "sha256", value: payloadHash },
              signatures: [{ signature: toBase64(signature), verifier: toBase64(text(pem)) }],
            },
          }),
        ),
      );
      const integratedTime = String(TEST_LOG_TIME / 1000);
      const logIndex = "123";
      const signed = `{"body":"${body}","integratedTime":${integratedTime},"logID":"${toHex(logId)}","logIndex":${logIndex}}`;
      const set = p1363ToDer(
        new Uint8Array(
          await crypto.subtle.sign(
            { name: "ECDSA", hash: "SHA-256" },
            options.untrustedLog === true ? rogueLog.privateKey : log.privateKey,
            text(signed),
          ),
        ),
      );

      return JSON.stringify({
        mediaType: "application/vnd.dev.sigstore.bundle.v0.3+json",
        verificationMaterial: {
          certificate: { rawBytes: toBase64(leafCertificate) },
          tlogEntries:
            options.noLogEntry === true
              ? []
              : [
                  {
                    logIndex,
                    logId: { keyId: toBase64(logId) },
                    kindVersion: { kind: "dsse", version: "0.0.1" },
                    integratedTime,
                    inclusionPromise: { signedEntryTimestamp: toBase64(set) },
                    canonicalizedBody: body,
                  },
                ],
        },
        dsseEnvelope: {
          payloadType,
          payload: toBase64(payload),
          signatures: [{ sig: toBase64(signature), keyid: "" }],
        },
      });
    },
  };
}

/** One shared test instance per test file (key generation is the slow part). */
export const TEST_SIGSTORE: Promise<TestSigstore> = createTestSigstore();
