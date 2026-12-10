/**
 * Stackra file contract:
 * Purpose: `LOG_RETENTION_ALLOWED`, the reviewed runway files that keep logs for less than ADR 0184's floor
 *          (`LOG_RETENTION`), by repository-relative path, each with its reason and the issue that closes the gap
 *          (STA-3956).
 * Boundary: data only; `structureFindings` passes it to `checkLogRetention`. An entry is a reviewed decision with a
 *           follow-up, never a way to quiet the check, and the check reports an entry whose file meets the floor.
 * Runtime: node
 * Governing contract: ADR 0184 (decision 5; amendment of 9 Dec 2026, STA-3956).
 */

/** Reviewed root runway files below the floor, by repository-relative path, to the reason. */
export const LOG_RETENTION_ALLOWED: Readonly<Record<string, string>> = Object.freeze({
  "runway.yaml":
    "core has no AWS account, so its Workers' logs have no S3 archive; the archive moves to Cloudflare R2 with a " +
    "Logpush job once infra-observability can provision one (STA-4003)",
});
