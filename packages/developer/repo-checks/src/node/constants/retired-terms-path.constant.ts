/**
 * Stackra file contract:
 * Purpose: `RETIRED_TERMS_PATH`, where the register of retired terms lives (STA-3945, STA-3947).
 * Boundary: data only; read by the config phase and `checkRetiredTerms`.
 * Runtime: node
 * Governing contract: ADR 0547; STA-3945; STA-3947.
 */

/** The register of retired terms: each term's pattern, and the ruling note an Accepted ADR that names it carries. */
export const RETIRED_TERMS_PATH = "apps/docs/adr/retired-terms.yaml";
