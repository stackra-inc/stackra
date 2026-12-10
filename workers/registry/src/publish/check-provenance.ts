/**
 * Stackra file contract:
 * Purpose: `checkProvenance`: the provenance check of one publish. The bundle must be a Sigstore DSSE bundle whose
 *          in-toto statement names this tarball (by SHA-512, as npm writes it, or SHA-256) and has a predicate type,
 *          and it must verify cryptographically against the pinned Sigstore trust root (`verifyBundle`): a Fulcio
 *          certificate for exactly the trusted publisher's workflow identity and OIDC issuer, a valid DSSE signature,
 *          and a Rekor entry whose signed entry timestamp verifies (STA-3976 F2; before it, the identity was a
 *          substring of the certificate bytes and nothing was verified).
 * Boundary: pure apart from Web Crypto. What `verifyBundle` does not check is listed in its file contract and in ADR
 *           0453's amendment of 2026-12-09.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 9, amendment 2026-12-09).
 */
import { fromBase64 } from "#src/bytes/from-base64";
import type { ProvenanceVerdict } from "#src/interfaces/provenance-verdict.type";
import type { PublisherRow } from "#src/interfaces/publisher-row.interface";
import type { ProvenanceTrust } from "#src/interfaces/provenance-trust.interface";
import type { SigstoreBundle } from "#src/interfaces/sigstore-bundle.interface";
import type { TarballDigests } from "#src/interfaces/tarball-digests.interface";
import { verifyBundle } from "#src/publish/sigstore/verify-bundle";

/** The in-toto statement inside the envelope. */
interface Statement {
  readonly predicateType?: unknown;
  readonly subject?: readonly {
    readonly digest?: { readonly sha256?: unknown; readonly sha512?: unknown };
  }[];
}

const refuse = (reason: string): ProvenanceVerdict => ({ ok: false, reason });

/**
 * The provenance check of one publish.
 *
 * @param bundle - the `.sigstore` attachment's text, or null when it is missing.
 * @param digests - the tarball's SHA-256 and SHA-512 hex; a subject matches by either (npm writes sha512).
 * @param publisher - the trusted publisher of the token's repository.
 * @param against - the trust root and the expected OIDC issuer.
 * @example
 * await checkProvenance(text, digests, publisher, { trust: SIGSTORE_PUBLIC_GOOD, issuer });
 * // { ok: true, predicateType: "https://slsa.dev/provenance/v1" }
 */
export async function checkProvenance(
  bundle: string | null,
  digests: Pick<TarballDigests, "sha256" | "sha512">,
  publisher: PublisherRow,
  against: ProvenanceTrust,
): Promise<ProvenanceVerdict> {
  if (bundle === null) return refuse("provenance bundle is missing");
  let parsed: SigstoreBundle;
  let statement: Statement;
  try {
    parsed = JSON.parse(bundle) as SigstoreBundle;
    const payload = parsed.dsseEnvelope?.payload;
    statement = JSON.parse(
      new TextDecoder().decode(fromBase64(typeof payload === "string" ? payload : "")),
    ) as Statement;
  } catch {
    return refuse("provenance bundle is not a Sigstore DSSE bundle");
  }
  if (parsed.dsseEnvelope?.payloadType !== "application/vnd.in-toto+json")
    return refuse("provenance bundle is not an in-toto statement");
  const matches = (subject: NonNullable<Statement["subject"]>[number]): boolean =>
    subject.digest?.sha512 === digests.sha512 || subject.digest?.sha256 === digests.sha256;
  if (!(statement.subject ?? []).some(matches))
    return refuse("provenance subject is not this tarball");
  if (typeof statement.predicateType !== "string")
    return refuse("provenance has no predicate type");
  // The statement read above is the one the verification covers: `verifyBundle` checks the same payload bytes.
  const verdict = await verifyBundle(parsed, against.trust, {
    identity: `https://github.com/${publisher.repository}/${publisher.workflow}@${publisher.ref}`,
    issuer: against.issuer,
  });
  if (!verdict.ok) return refuse(verdict.reason);
  return { ok: true, predicateType: statement.predicateType };
}
