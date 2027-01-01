/**
 * Stackra file contract:
 * Purpose: unit tests of `renderStaticSiteWranglerConfig`: renders Cloudflare Workers static-assets `wrangler.jsonc`
 *          for single static sites, Fumadocs prerender outputs, custom domains, route patterns, `notFound` modes,
 *          `htmlHandling`, `directoryPrefix`, and refuses missing `name` or `outputDir`.
 * Boundary: pure unit tests; no filesystem or network calls.
 * Runtime: isomorphic (vitest)
 * Governing contract: ADR 0284; ADR 0514; ADR 0022.
 */
import { describe, expect, it } from "vitest";

import { renderStaticSiteWranglerConfig } from "#core/functions/render-static-site-wrangler.function";

describe("renderStaticSiteWranglerConfig", () => {
  it("renders a Cloudflare Workers static-assets wrangler config with defaults", () => {
    expect(
      renderStaticSiteWranglerConfig({
        name: "handbook",
        outputDir: ".stackra/site/build/client",
      }),
    ).toEqual({
      name: "handbook",
      compatibility_date: "2026-01-01",
      assets: {
        directory: ".stackra/site/build/client",
        not_found_handling: "404-page",
      },
    });
  });

  it("renders domain as custom_domain route alongside additional routes, htmlHandling, and directoryPrefix", () => {
    expect(
      renderStaticSiteWranglerConfig(
        {
          name: "stackra-docs",
          outputDir: ".stackra/site/build/client",
          notFound: "404-page",
          htmlHandling: "drop-trailing-slash",
          compatibilityDate: "2026-12-01",
          workersDev: false,
          previewUrls: false,
          domain: "docs.stackra.figentra.com",
          routes: ["stackra.figentra.com/docs/*"],
        },
        { directoryPrefix: "../.." },
      ),
    ).toEqual({
      name: "stackra-docs",
      compatibility_date: "2026-12-01",
      workers_dev: false,
      preview_urls: false,
      assets: {
        directory: "../../.stackra/site/build/client",
        not_found_handling: "404-page",
        html_handling: "drop-trailing-slash",
      },
      routes: [
        { pattern: "docs.stackra.figentra.com", custom_domain: true },
        { pattern: "stackra.figentra.com/docs/*" },
      ],
    });
  });

  it("supports single-page-application notFound mode and fallback options", () => {
    expect(
      renderStaticSiteWranglerConfig(
        { notFound: "single-page-application" },
        {
          defaultName: "dashboard",
          defaultOutputDir: "dist",
          defaultCompatibilityDate: "2026-11-15",
        },
      ),
    ).toEqual({
      name: "dashboard",
      compatibility_date: "2026-11-15",
      assets: {
        directory: "dist",
        not_found_handling: "single-page-application",
      },
    });
  });

  it("refuses when name or outputDir cannot be resolved", () => {
    expect(() => renderStaticSiteWranglerConfig({})).toThrow(
      /RunwayInvalidError|targets.static-site|name|outputDir/i,
    );
  });
});
