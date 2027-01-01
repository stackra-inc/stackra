/**
 * Stackra file contract:
 * Purpose: `STATIC_SITE_WRANGLER_PATH`, the generated Cloudflare Workers static-assets config path inside a static
 *          site member's folder.
 * Boundary: constant only.
 * Runtime: isomorphic
 * Governing contract: ADR 0284; ADR 0514.
 */

/** Generated static-assets wrangler config path inside a site's folder. */
export const STATIC_SITE_WRANGLER_PATH = ".stackra/static-site/wrangler.jsonc";
