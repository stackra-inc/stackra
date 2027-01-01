/**
 * Stackra file contract:
 * Purpose: `RenderStaticSiteWranglerOptions`, fallback options for `renderStaticSiteWranglerConfig`.
 * Boundary: type-only.
 * Runtime: isomorphic
 * Governing contract: ADR 0284; ADR 0514; ADR 0519.
 */

/** Options providing fallback values when a site omits optional fields. */
export interface RenderStaticSiteWranglerOptions {
  readonly defaultName?: string | undefined;
  readonly defaultCompatibilityDate?: string | undefined;
  readonly defaultOutputDir?: string | undefined;
  readonly directoryPrefix?: string | undefined;
}
