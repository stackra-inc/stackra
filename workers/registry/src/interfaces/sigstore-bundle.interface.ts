/**
 * Stackra file contract:
 * Purpose: `SigstoreBundle`: the parts of a Sigstore bundle (v0.1 to v0.3, protobuf JSON) the provenance check reads:
 *          the signing certificate, the transparency-log entries and the DSSE envelope (STA-3976 F2).
 * Boundary: types only; every field is `unknown` until the check has looked at it, because the bundle comes from the client.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 9, amendment 2026-12-09).
 */
import type { SigstoreTlogEntry } from "#src/interfaces/sigstore-tlog-entry.interface";

/** The parts of a Sigstore bundle this check reads. */
export interface SigstoreBundle {
  readonly verificationMaterial?: {
    readonly certificate?: { readonly rawBytes?: unknown };
    readonly x509CertificateChain?: {
      readonly certificates?: readonly { readonly rawBytes?: unknown }[];
    };
    readonly tlogEntries?: readonly SigstoreTlogEntry[];
  };
  readonly dsseEnvelope?: {
    readonly payload?: unknown;
    readonly payloadType?: unknown;
    readonly signatures?: readonly { readonly sig?: unknown }[];
  };
}
