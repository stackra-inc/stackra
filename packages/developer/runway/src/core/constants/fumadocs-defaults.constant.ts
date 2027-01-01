/**
 * Stackra file contract:
 * Purpose: `FUMADOCS_DEFAULTS`, default static-site settings for a Fumadocs docs member.
 * Boundary: frozen data only.
 * Runtime: isomorphic
 * Governing contract: ADR 0514; ADR 0284.
 */

/** Default static-site settings for a Fumadocs docs member. */
export const FUMADOCS_DEFAULTS = Object.freeze({
  build: "stackra build",
  outputDir: ".stackra/site/build/client",
  notFound: "404-page",
  htmlHandling: "drop-trailing-slash",
  provider: "cloudflare-workers",
} as const);
