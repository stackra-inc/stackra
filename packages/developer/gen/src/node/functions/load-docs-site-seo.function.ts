/**
 * Stackra file contract:
 * Purpose: `loadDocsSiteSeo`, the import of `@stackra/seo` for a generated Fumadocs site (STA-3932). The SEO patterns
 *          and the share-card renderers (Satori, resvg's WebAssembly, intl-messageformat) serve only the docs site, so
 *          `@stackra/seo` is an optional peer of gen: a docs member installs it, every other member never does. A
 *          missing package is one error that says what to add; any other failure of the import is the package's own
 *          and passes on unchanged.
 * Boundary: loads what `load` loads; reads no file and no environment.
 * Runtime: node
 * Governing contract: ADR 0301 (the SEO chain); ADR 0514 (the Fumadocs site); ADR 0003 (amendment of 2026-12-09: a
 *                     package one path needs is an optional peer); STA-3932.
 */
import type { DocsSiteSeoKit } from "#core/types/docs-site-seo-kit.type";

/** What to do when the peer is not installed. */
const INSTRUCTION =
  "A Fumadocs docs site needs @stackra/seo, an optional peer of @stackra/gen that draws its head tags, sitemap and share cards: add it to this docs member (`pnpm add -D @stackra/seo`)";

/**
 * The SEO kit of a Fumadocs site.
 *
 * @param load - the import of `@stackra/seo`; a test passes one that fails as a missing package does.
 * @throws Error naming the package to add when `@stackra/seo` is not installed.
 * @example
 * const seo = await loadDocsSiteSeo();
 * emitDocsSite({ ...input, seo }, "fumadocs");
 */
export async function loadDocsSiteSeo(
  load: () => Promise<DocsSiteSeoKit> = () => import("@stackra/seo"),
): Promise<DocsSiteSeoKit> {
  try {
    return await load();
  } catch (error) {
    const { code, message } = error as { code?: string; message?: string };
    if (code === "ERR_MODULE_NOT_FOUND" && message?.includes("'@stackra/seo'"))
      throw new Error(INSTRUCTION, { cause: error });
    throw error;
  }
}
