/**
 * Stackra file contract:
 * Purpose: `AppAttestationResult`, what checking an App Attest attestation answers: the device key to keep, or the
 *          check that failed.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: STA-3682 (lifted from tanel-hq/agentic #172); Apple, "Validating apps that connect to your
 *                     server".
 */

import type { AttestationRefusal } from "#core/types/attestation-refusal.type";

/** The attested key (its SubjectPublicKeyInfo, DER) and the App Attest environment, or the failed check. */
export type AppAttestationResult =
  | {
      readonly ok: true;
      readonly publicKeyInfo: Uint8Array;
      readonly environment: "production" | "development";
    }
  | { readonly ok: false; readonly refusal: AttestationRefusal };
