/**
 * Stackra file contract:
 * Purpose: `AppAssertionResult`, what checking an App Attest assertion answers: the new counter to store, or the
 *          check that failed.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: STA-3682 (lifted from tanel-hq/agentic #172); Apple, "Validating apps that connect to your
 *                     server".
 */

import type { AttestationRefusal } from "#core/types/attestation-refusal.type";

/** The assertion's counter when every check passed, or the failed check. */
export type AppAssertionResult =
  | { readonly ok: true; readonly counter: number }
  | { readonly ok: false; readonly refusal: AttestationRefusal };
