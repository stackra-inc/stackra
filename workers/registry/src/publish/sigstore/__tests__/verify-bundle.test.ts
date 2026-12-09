/**
 * Stackra file contract:
 * Purpose: unit tests of `verifyBundle`, `parseCertificate` and the DER reader (STA-3976 F2):
 *          - a real npm provenance bundle (sigstore@5.0.2, its SLSA v1 bundle from registry.npmjs.org, read
 *            2026-12-09) verifies against the pinned public-good trust root, and every tampered copy of it is refused;
 *          - bundles of the test Sigstore instance cover each refusal one at a time: identity, issuer, CA, log key,
 *            log body, certificate window and missing pieces;
 *          - hostile DER never reads outside its bytes.
 * Boundary: pure apart from Web Crypto; no network (the real bundle is a checked-in fixture).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0453 (decision 9, amendment 2026-12-09).
 */
import { readFileSync } from "node:fs";

import {
  type BundleOptions,
  TEST_ISSUER,
  TEST_SIGSTORE,
} from "#src/__tests__/fixtures/sigstore.fixture";
import { fromBase64 } from "#src/bytes/from-base64";
import { toBase64 } from "#src/bytes/to-base64";
import { SIGSTORE_PUBLIC_GOOD } from "#src/constants/sigstore-public-good.constant";
import type { SigstoreBundle } from "#src/interfaces/sigstore-bundle.interface";
import { DerError } from "#src/publish/sigstore/der-error";
import { parseCertificate } from "#src/publish/sigstore/parse-certificate";
import { readDer } from "#src/publish/sigstore/read-der";
import { verifyBundle } from "#src/publish/sigstore/verify-bundle";

/** The real bundle: GitHub Actions signed it for sigstore/sigstore-js's release workflow. */
const REAL_TEXT = readFileSync(
  new URL("fixtures/sigstore-5.0.2.sigstore.json", import.meta.url),
  "utf8",
);
const REAL_IDENTITY =
  "https://github.com/sigstore/sigstore-js/.github/workflows/release.yml@refs/heads/main";
const GITHUB = { identity: REAL_IDENTITY, issuer: "https://token.actions.githubusercontent.com" };

/** The fields of the real bundle the tamper cases change. */
interface RealBundle extends SigstoreBundle {
  dsseEnvelope: { payload: string; payloadType: string; signatures: { sig: string }[] };
  verificationMaterial: {
    certificate: { rawBytes: string };
    tlogEntries: {
      integratedTime: string;
      logId: { keyId: string };
      inclusionPromise: { signedEntryTimestamp: string };
    }[];
  };
}

/** One log entry of the real bundle. */
type RealEntry = RealBundle["verificationMaterial"]["tlogEntries"][number];

/** A fresh mutable copy of the real bundle. */
const real = (): RealBundle => JSON.parse(REAL_TEXT) as RealBundle;

/** The real bundle's first log entry (it has one). */
const entryOf = (bundle: RealBundle): RealEntry => {
  const [entry] = bundle.verificationMaterial.tlogEntries;
  if (entry === undefined) throw new Error("the real bundle has a log entry");
  return entry;
};

/** Flips one bit of a base64 field's bytes. */
const flip = (value: string, at = 10): string => {
  const bytes = fromBase64(value);
  bytes[at] = (bytes[at] ?? 0) ^ 0x01;
  return toBase64(bytes);
};

const IDENTITY =
  "https://github.com/stackra-inc/stackra/.github/workflows/release.yml@refs/heads/main";
const STATEMENT = { _type: "https://in-toto.io/Statement/v1", predicateType: "p", subject: [] };

/** A test-instance bundle with `options`, verified against the test trust root. */
async function testVerdict(
  options: BundleOptions = {},
  expected = { identity: IDENTITY, issuer: TEST_ISSUER },
) {
  const sigstore = await TEST_SIGSTORE;
  const bundle = JSON.parse(await sigstore.bundle(STATEMENT, IDENTITY, options)) as SigstoreBundle;
  return verifyBundle(bundle, sigstore.trust, expected);
}

describe("verifyBundle on a real npm provenance bundle", () => {
  it("verifies against the pinned Sigstore public-good trust root", async () => {
    const verdict = await verifyBundle(real(), SIGSTORE_PUBLIC_GOOD, GITHUB);
    expect(verdict.ok).toBe(true);
  });

  it("parses the real Fulcio certificate exactly", () => {
    const leaf = parseCertificate(fromBase64(real().verificationMaterial.certificate.rawBytes));
    expect(leaf.sanUris).toEqual([REAL_IDENTITY]);
    expect(leaf.curve).toBe("P-256");
    expect(leaf.signatureAlgorithm).toBe("1.2.840.10045.4.3.3");
    expect(leaf.notAfter - leaf.notBefore).toBe(600_000);
  });

  /** One tamper case: what it changes, the expected signer, and the refusal it must get. */
  type Tamper = [string, (bundle: RealBundle) => void, typeof GITHUB, string];
  it.each<Tamper>([
    ["another workflow identity", () => {}, { ...GITHUB, identity: IDENTITY }, "was not signed by"],
    [
      "another issuer",
      () => {},
      { ...GITHUB, issuer: "https://evil.example" },
      "was not issued for",
    ],
    [
      "a changed payload",
      (bundle) => {
        bundle.dsseEnvelope.payload = flip(bundle.dsseEnvelope.payload, 40);
      },
      GITHUB,
      "envelope signature does not verify",
    ],
    [
      "a changed envelope signature",
      (bundle) => {
        const [signature] = bundle.dsseEnvelope.signatures;
        if (signature !== undefined) signature.sig = flip(signature.sig, 20);
      },
      GITHUB,
      "envelope signature does not verify",
    ],
    [
      "a changed signed entry timestamp",
      (bundle) => {
        const entry = entryOf(bundle);
        entry.inclusionPromise.signedEntryTimestamp = flip(
          entry.inclusionPromise.signedEntryTimestamp,
          20,
        );
      },
      GITHUB,
      "signed entry timestamp does not verify",
    ],
    [
      "a moved log time",
      (bundle) => {
        const entry = entryOf(bundle);
        entry.integratedTime = String(Number(entry.integratedTime) + 1);
      },
      GITHUB,
      "signed entry timestamp does not verify",
    ],
    [
      "an unknown log",
      (bundle) => {
        entryOf(bundle).logId.keyId = toBase64(new Uint8Array(32));
      },
      GITHUB,
      "not logged by a trusted Rekor log",
    ],
    [
      "no log entry",
      (bundle) => {
        bundle.verificationMaterial.tlogEntries = [];
      },
      GITHUB,
      "no transparency log entry",
    ],
    [
      "a changed certificate",
      (bundle) => {
        // Byte 200 sits inside the TBS (past the names), so the certificate still parses but no longer matches.
        const material = bundle.verificationMaterial;
        material.certificate.rawBytes = flip(material.certificate.rawBytes, 200);
      },
      GITHUB,
      "provenance",
    ],
  ])("refuses %s", async (_, change, expected, reason) => {
    const bundle = real();
    change(bundle);
    const verdict = await verifyBundle(bundle, SIGSTORE_PUBLIC_GOOD, expected);
    expect(verdict.ok).toBe(false);
    if (!verdict.ok) expect(verdict.reason).toContain(reason);
  });

  it("refuses it against a trust root that does not list its Fulcio authority", async () => {
    const verdict = await verifyBundle(
      real(),
      { ...SIGSTORE_PUBLIC_GOOD, certificateAuthorities: [] },
      GITHUB,
    );
    expect(verdict).toEqual({
      ok: false,
      reason: "provenance certificate was not issued by a trusted Fulcio authority",
    });
  });
});

describe("verifyBundle on test-instance bundles", () => {
  it("passes a bundle that is right in every part", async () => {
    expect((await testVerdict()).ok).toBe(true);
  });

  it("reads the older raw issuer extension when the UTF8String one is absent", async () => {
    expect((await testVerdict({ issuerExtension: "v1" })).ok).toBe(true);
  });

  it.each<[string, BundleOptions, string]>([
    ["a second SAN URI", { sanUris: [IDENTITY, "https://example.com"] }, "was not signed by"],
    ["no issuer extension", { issuer: null }, "was not issued for"],
    ["another issuer", { issuer: "https://accounts.example.com" }, "was not issued for"],
    ["an untrusted CA", { untrustedCa: true }, "not issued by a trusted Fulcio authority"],
    ["an untrusted log key", { untrustedLog: true }, "signed entry timestamp does not verify"],
    [
      "a log entry for another payload",
      { foreignPayloadHash: true },
      "log entry is for another payload",
    ],
    [
      "a certificate issued after the log time",
      { notBeforeOffset: 60_000 },
      "outside its certificate's validity",
    ],
    [
      "a certificate expired at the log time",
      { notBeforeOffset: -700_000 },
      "outside its certificate's validity",
    ],
    ["no log entry", { noLogEntry: true }, "no transparency log entry"],
  ])("refuses %s", async (_, options, reason) => {
    const verdict = await testVerdict(options);
    expect(verdict.ok).toBe(false);
    if (!verdict.ok) expect(verdict.reason).toContain(reason);
  });

  it("refuses a log entry whose body names another certificate", async () => {
    const sigstore = await TEST_SIGSTORE;
    const first = JSON.parse(await sigstore.bundle(STATEMENT, IDENTITY)) as RealBundle;
    const second = JSON.parse(await sigstore.bundle(STATEMENT, IDENTITY)) as RealBundle;
    // The first bundle's envelope and certificate with the second bundle's (validly signed) log entry.
    first.verificationMaterial.tlogEntries = second.verificationMaterial.tlogEntries;
    const verdict = await verifyBundle(first, sigstore.trust, {
      identity: IDENTITY,
      issuer: TEST_ISSUER,
    });
    expect(verdict).toEqual({
      ok: false,
      reason: "provenance log entry is for another signature or certificate",
    });
  });

  it("refuses a bundle with no certificate or a malformed one", async () => {
    const sigstore = await TEST_SIGSTORE;
    const expected = { identity: IDENTITY, issuer: TEST_ISSUER };
    expect(await verifyBundle({}, sigstore.trust, expected)).toEqual({
      ok: false,
      reason: "provenance has no signing certificate",
    });
    const malformed = {
      verificationMaterial: {
        certificate: { rawBytes: toBase64(new Uint8Array([0x30, 0x84, 1])) },
      },
    };
    const verdict = await verifyBundle(malformed, sigstore.trust, expected);
    expect(verdict.ok).toBe(false);
    if (!verdict.ok) expect(verdict.reason).toContain("provenance certificate is malformed");
  });
});

describe("readDer", () => {
  it.each([
    ["a length past the end", [0x30, 0x05, 0x00]],
    ["an indefinite length", [0x30, 0x80, 0x00, 0x00]],
    ["a high tag number", [0x1f, 0x01, 0x00]],
    ["a truncated header", [0x30]],
  ])("refuses %s", (_, bytes) => {
    expect(() => readDer(new Uint8Array(bytes), 0)).toThrow(DerError);
  });
});
