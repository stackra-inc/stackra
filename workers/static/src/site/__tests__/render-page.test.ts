/**
 * Stackra file contract:
 * Purpose: unit tests of the host's one HTML page: generated as index.html and 404.html, branded (wordmark, footer),
 *          self-contained, free of any schema listing, and served for unknown paths by wrangler.jsonc's `404-page`; and
 *          its share and search head from `@stackra/seo` (title, description, canonical, Open Graph and X card with the
 *          Figentra share card, light and dark theme colours, noindex) with the host's own icons (STA-3788).
 * Boundary: pure, apart from reading the member's wrangler.jsonc.
 * Runtime: node
 * Governing contract: ADR 0284 (hosted static files); ADR 0022 (test placement); STA-3788.
 */
// @covers sta-401:FR-001 sta-401:FR-002 sta-401:P-001 sta-401:P-002
import { readFileSync } from "node:fs";

import type { SchemaSource } from "#src/interfaces";
import { planSite } from "#src/site/plan-site";
import { renderPage } from "#src/site/render-page";

const schema: SchemaSource = {
  file: "tools/schemas/runway-app.schema.json",
  text: JSON.stringify({
    $id: "https://static.stackra.figentra.com/schemas/runway/app.json",
    title: "Runway app",
  }),
};

describe("renderPage", () => {
  it("is generated as both index.html and 404.html", () => {
    const files = new Map(
      planSite([schema], [{ version: "1.0.0", schemas: [schema] }]).map((file) => [
        file.path,
        file.body,
      ]),
    );
    expect(files.get("/index.html")).toBe(renderPage());
    expect(files.get("/404.html")).toBe(renderPage());
  });

  it("lists no schema, even when the site has some", () => {
    const page = renderPage();
    expect(page).not.toContain("/schemas");
    expect(page).not.toContain("Runway app");
    expect(page).not.toContain(".json");
  });

  it("carries the Figentra wordmark, the docs link and the legal footer", () => {
    const page = renderPage();
    expect(page).toMatch(/<svg [^>]*role="img" aria-label="Figentra">/);
    expect(page).toContain("<title>Figentra static files</title>");
    expect(page).toContain('<a href="https://docs.stackra.figentra.com">');
    expect(page).toContain("<footer>© Figentra Technologies L.L.C.</footer>");
    expect(page).toContain('<html lang="en">');
    expect(page).toContain("@media (prefers-color-scheme: dark)");
  });

  it("runs no script and loads nothing but its own icons", () => {
    const page = renderPage();
    expect(page).not.toMatch(/<script|<img|<iframe|\ssrc=|url\(|@import/i);
    expect(page).toContain("default-src 'none'");
    expect(page).toContain("img-src 'self'");
    // Every link is the canonical URL or one of the host's own icons, all on this host.
    const links = [...page.matchAll(/<link ([^>]*)>/g)].map((match) => match[1] ?? "");
    expect(links).toEqual([
      'rel="canonical" href="https://static.figentra.com/"',
      'rel="icon" href="/favicon.ico" sizes="32x32"',
      'rel="icon" href="/favicon.svg" type="image/svg+xml"',
      'rel="apple-touch-icon" href="/apple-touch-icon.png"',
    ]);
  });

  it("carries its share and search head, kept out of search", () => {
    const page = renderPage();
    for (const tag of [
      '<meta name="description" content="The static host of Figentra products',
      '<meta name="robots" content="noindex, nofollow">',
      '<meta property="og:site_name" content="Figentra">',
      '<meta property="og:url" content="https://static.figentra.com/">',
      '<meta property="og:image" content="https://static.figentra.com/og/figentra.png">',
      '<meta property="og:image:width" content="1200">',
      '<meta property="og:image:height" content="630">',
      '<meta name="twitter:card" content="summary_large_image">',
      '<meta name="theme-color" media="(prefers-color-scheme: light)"',
      '<meta name="theme-color" media="(prefers-color-scheme: dark)"',
    ])
      expect(page).toContain(tag);
  });
});

describe("wrangler.jsonc", () => {
  it("serves the generated 404.html for unknown paths", () => {
    const config = readFileSync(new URL("../../../wrangler.jsonc", import.meta.url), "utf8");
    expect(config).toMatch(/"not_found_handling":\s*"404-page"/);
  });
});
