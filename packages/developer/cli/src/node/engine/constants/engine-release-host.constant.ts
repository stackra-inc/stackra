/**
 * Stackra file contract:
 * Purpose: `ENGINE_RELEASE_HOST`, the origin the vendor's own install script downloads a pinned engine version from
 *          (`<host>/encore-<version>-<target>.tar.gz`). `STACKRA_ENGINE_HOST` replaces it with a mirror served over https
 *          (or plain http on this machine) with the same file names; the pinned checksums still decide what is accepted.
 * Boundary: data only. Loop 1 downloads from the vendor; Stackra's own mirror comes before public launch, after the
 *           licence check (questionnaire V5, ADR 0517 decision 14).
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 8; questionnaire V5.
 */

/** The vendor's release host; the file name is added by `engineArchiveUrl`. */
export const ENGINE_RELEASE_HOST = "https://d2f391esomvqpi.cloudfront.net";
