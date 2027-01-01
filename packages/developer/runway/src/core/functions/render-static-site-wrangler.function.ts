/**
 * Stackra file contract:
 * Purpose: `renderStaticSiteWranglerConfig(site, options?)`, renders a Cloudflare Workers static-assets
 *          `wrangler.jsonc` config object from a `static-site` (or `fumadocs`) target's settings.
 * Boundary: pure; no filesystem or network calls.
 * Runtime: isomorphic
 * Governing contract: ADR 0284; ADR 0514; ADR 0519.
 */
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import type { RenderStaticSiteWranglerOptions } from "#core/types/render-static-site-wrangler-options.type";
import type { StaticSiteMemberSettings } from "#core/types/static-site-member-settings.type";

const DEFAULT_COMPATIBILITY_DATE = "2026-01-01";

const defined = (entries: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(entries).filter(([, value]) => value !== undefined));

/**
 * Renders the Cloudflare Workers static-assets wrangler config for a static site.
 *
 * @throws RunwayInvalidError when no Worker name or output directory can be resolved.
 * @example
 * renderStaticSiteWranglerConfig({ name: "handbook", outputDir: ".stackra/site/build/client", notFound: "404-page" });
 */
export function renderStaticSiteWranglerConfig(
  site: StaticSiteMemberSettings,
  options: RenderStaticSiteWranglerOptions = {},
): Record<string, unknown> {
  const name = site.name ?? options.defaultName;
  const outputDir = site.outputDir ?? options.defaultOutputDir;
  const issues: { path: string; message: string }[] = [];
  if (name === undefined || name.length === 0)
    issues.push({ path: "name", message: "Set a Worker name for the static site" });
  if (outputDir === undefined || outputDir.length === 0)
    issues.push({ path: "outputDir", message: "Set outputDir for the static site's assets" });
  if (issues.length > 0 || outputDir === undefined)
    throw new RunwayInvalidError("targets.static-site", issues);

  const directory =
    options.directoryPrefix === undefined
      ? outputDir
      : `${options.directoryPrefix.replace(/\/+$/, "")}/${outputDir.replace(/^\.\//, "")}`;

  const routes: Array<{ pattern: string; custom_domain?: boolean }> = [];
  if (site.domain !== undefined) routes.push({ pattern: site.domain, custom_domain: true });
  for (const pattern of site.routes ?? []) routes.push({ pattern });

  return defined({
    name,
    compatibility_date:
      site.compatibilityDate ?? options.defaultCompatibilityDate ?? DEFAULT_COMPATIBILITY_DATE,
    workers_dev: site.workersDev,
    preview_urls: site.previewUrls,
    assets: defined({
      directory,
      not_found_handling: site.notFound ?? "404-page",
      html_handling: site.htmlHandling,
    }),
    routes: routes.length > 0 ? routes : undefined,
  });
}
