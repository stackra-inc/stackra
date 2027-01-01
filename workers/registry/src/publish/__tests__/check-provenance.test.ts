/**
 * Stackra file contract:
 * Purpose: unit tests of `checkProvenance`: a signed bundle whose subject matches by SHA-512 (as npm writes it) or
 *          SHA-256 passes with its predicate type; a missing bundle, a malformed bundle, a non-in-toto envelope, a
 *          foreign subject and a bundle signed for another workflow are refused (STA-3976 F2: the identity is the
 *          certificate's exact SAN after cryptographic verification, not a substring).
 * Boundary: pure apart from Web Crypto; the bundles come from the test Sigstore instance.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0453 (decision 9, amendment 2026-12-09).
 */
import { identityOf, sigstoreBundle } from "#src/__tests__/fixtures/registry.fixture";
import { TEST_ISSUER, TEST_SIGSTORE } from "#src/__tests__/fixtures/sigstore.fixture";
import type { ProvenanceTrust } from "#src/interfaces/provenance-trust.interface";
import type { PublisherRow } from "#src/interfaces/publisher-row.interface";
import { checkProvenance } from "#src/publish/check-provenance";

const PUBLISHER: PublisherRow = {
  scope: "@stackra",
  repository: "stackra-inc/stackra",
  repository_id: "1425140001",
  repository_owner_id: "314302700",
  workflow: ".github/workflows/release.yml",
  ref: "refs/heads/main",
  environment: "release",
};

const DIGESTS = { sha256: "a256", sha512: "a512" };

const against = async (): Promise<ProvenanceTrust> => ({
  trust: (await TEST_SIGSTORE).trust,
  issuer: TEST_ISSUER,
});

describe("checkProvenance", () => {
  it.each([
    ["npm's sha512 subject", { sha512: "a512" }],
    ["a sha256 subject", { sha256: "a256" }],
  ])("passes the trusted publisher's bundle for this tarball by %s", async (_, digest) => {
    const bundle = await sigstoreBundle(digest, identityOf("stackra-inc/stackra"));
    expect(await checkProvenance(bundle, DIGESTS, PUBLISHER, await against())).toEqual({
      ok: true,
      predicateType: "https://slsa.dev/provenance/v1",
    });
  });

  it.each([
    ["a missing bundle", async () => null, "provenance bundle is missing"],
    ["a malformed bundle", async () => "{", "provenance bundle is not a Sigstore DSSE bundle"],
    [
      "another tarball's bundle",
      () => sigstoreBundle({ sha512: "other" }, identityOf("stackra-inc/stackra")),
      "provenance subject is not this tarball",
    ],
    [
      "another workflow's bundle",
      () => sigstoreBundle({ sha512: "a512" }, identityOf("someone/else")),
      "provenance was not signed by https://github.com/stackra-inc/stackra/",
    ],
    [
      // The old check passed this: the publisher's identity is a substring of a longer SAN.
      "a SAN that only contains the identity",
      () =>
        sigstoreBundle({ sha512: "a512" }, identityOf("stackra-inc/stackra"), {
          sanUris: [`${identityOf("stackra-inc/stackra")}-evil`],
        }),
      "provenance was not signed by",
    ],
  ])("refuses %s", async (_, make, reason) => {
    const verdict = await checkProvenance(await make(), DIGESTS, PUBLISHER, await against());
    expect(verdict.ok).toBe(false);
    if (!verdict.ok) expect(verdict.reason).toContain(reason);
  });

  it("refuses an envelope that is not an in-toto statement", async () => {
    const bundle = JSON.parse(
      await sigstoreBundle({ sha512: "a512" }, identityOf("stackra-inc/stackra")),
    ) as { dsseEnvelope: { payloadType: string } };
    bundle.dsseEnvelope.payloadType = "text/plain";
    const verdict = await checkProvenance(
      JSON.stringify(bundle),
      DIGESTS,
      PUBLISHER,
      await against(),
    );
    expect(verdict).toEqual({ ok: false, reason: "provenance bundle is not an in-toto statement" });
  });
});
