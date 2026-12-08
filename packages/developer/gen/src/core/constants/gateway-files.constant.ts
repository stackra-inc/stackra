/**
 * Stackra file contract:
 * Purpose: `GATEWAY_FILES`, where gen writes a product's API gateway Worker (STA-3827), relative to the repository
 *          root: one plain JavaScript module (`main`) holding the route table and the gateway's code, so wrangler
 *          bundles it with no install and no import.
 * Boundary: data only. It sits under the gitignored `.stackra/` at the root. Runway's `WORKER_GATEWAY.files.entry`
 *           names the same path; the CLI's contract test holds the two equal, since Runway never imports gen.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-09); STA-3827.
 */

/** The gateway output paths, relative to the repository root. */
export const GATEWAY_FILES = {
  /** The Worker module wrangler bundles (`main`). */
  entry: ".stackra/gateway/worker.js",
} as const;
