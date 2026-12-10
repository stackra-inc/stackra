/**
 * Stackra file contract:
 * Purpose: unit tests of `pageMeta` (STA-3788): an English page's head (title, description from the tagline,
 *          canonical on the registry host, en/ar/x-default alternates, Open Graph with the Figentra share card at
 *          1200×630 and the Arabic alternate locale, the X large-image card, light and dark theme colours, the inline
 *          favicon), an Arabic page's canonical, locale and description, a package's own description, an error page
 *          kept out of search, and escaped values; and the shell (`browsePage`) carrying it under a CSP that allows
 *          only the inline favicon as an image.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0301; STA-3788.
 */
import { describe, expect, it } from "vitest";

import { browsePage } from "#src/browse/browse-page";
import { pageMeta } from "#src/browse/page-meta";
import { BROWSE_MESSAGES } from "#src/constants/browse-messages.constant";

/** The home page in English. */
const HOME = {
  locale: "en",
  title: "Figentra Registry",
  path: "/",
  host: "npm.figentra.com",
  status: 200,
} as const;

describe("pageMeta", () => {
  it("writes an English page's whole share and search head", () => {
    const head = pageMeta(HOME);
    for (const tag of [
      "<title>Figentra Registry</title>",
      `<meta name="description" content="${BROWSE_MESSAGES.en.tagline}">`,
      '<link rel="canonical" href="https://npm.figentra.com/">',
      '<link rel="alternate" hreflang="en" href="https://npm.figentra.com/">',
      '<link rel="alternate" hreflang="ar" href="https://npm.figentra.com/ar/">',
      '<link rel="alternate" hreflang="x-default" href="https://npm.figentra.com/">',
      '<meta property="og:site_name" content="Figentra Registry">',
      '<meta property="og:url" content="https://npm.figentra.com/">',
      '<meta property="og:locale" content="en_US">',
      '<meta property="og:locale:alternate" content="ar_AR">',
      '<meta property="og:image" content="https://static.figentra.com/og/figentra.png">',
      '<meta property="og:image:width" content="1200">',
      '<meta property="og:image:height" content="630">',
      '<meta name="twitter:card" content="summary_large_image">',
      '<meta name="theme-color" media="(prefers-color-scheme: light)" content="#F5F6F3">',
      '<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0B0D0F">',
    ])
      expect(head).toContain(tag);
    expect(head).toContain('<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,');
    expect(head).not.toContain("robots");
  });

  it("writes an Arabic page on its own path, locale and tagline", () => {
    const head = pageMeta({ ...HOME, locale: "ar", path: "/@stackra" });
    expect(head).toContain('<link rel="canonical" href="https://npm.figentra.com/ar/@stackra">');
    expect(head).toContain('<meta property="og:locale" content="ar_AR">');
    expect(head).toContain('<meta property="og:locale:alternate" content="en_US">');
    expect(head).toContain(`<meta name="description" content="${BROWSE_MESSAGES.ar.tagline}">`);
  });

  it("takes a package's own description, escaped", () => {
    expect(pageMeta({ ...HOME, description: 'Money & "tax" <helpers>' })).toContain(
      '<meta name="description" content="Money &amp; &quot;tax&quot; &lt;helpers&gt;">',
    );
  });

  it("keeps an error page out of search", () => {
    expect(pageMeta({ ...HOME, status: 404 })).toContain(
      '<meta name="robots" content="noindex, nofollow">',
    );
  });

  it("is the head of the browser shell, whose CSP allows only the inline favicon as an image", async () => {
    const response = await browsePage({
      locale: "en",
      title: "Figentra Registry",
      body: "<h1>Hi</h1>",
      query: "",
      path: "/",
      status: 200,
      headers: {},
      host: "npm.figentra.com",
    });
    const page = await response.text();
    expect(page).toContain('<link rel="canonical" href="https://npm.figentra.com/">');
    // One title in the head (the wordmark SVG in the body carries its own <title> for its name).
    const head = page.slice(0, page.indexOf("</head>"));
    expect(head.match(/<title>/g)).toHaveLength(1);
    expect(response.headers.get("content-security-policy")).toContain("img-src 'self' data:;");
  });
});
