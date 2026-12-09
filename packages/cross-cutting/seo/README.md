# @stackra/seo

How a Stackra site is found (ADR 0301): one SEO chain per route, hreflang alternates and locale paths that client code
can call, structured data that cannot break a page, canonical redirects that depend on the URL alone, robots rules per
crawler, sitemaps paged within the protocol limits, and the Open Graph image of a site, a page or a product.

**Tier:** `tier:lib` (`packages/cross-cutting/seo`). Entries `.`, `./contracts`, `./server` and `./worker` (the old
`./og`, `./robots` and `./sitemap` entries are folded in). Depends on `@stackra/config`, `@stackra/container`,
`@stackra/contracts`, `@stackra/i18n`, `@stackra/support` (`escapeXml`), `@stackra/validation`, zod, satori and `@resvg/resvg-wasm`.

## What is here

| Entry         | Symbol                                 | Use                                                                                      |
| ------------- | -------------------------------------- | ---------------------------------------------------------------------------------------- |
| `.`           | `SeoConfig`                            | the configuration (key `seo`): title template, robots groups, sitemap paging, OG route   |
| `.`           | `SeoConfig$`                           | the shipped schema a member's generated override extends                                 |
| `.`           | `Changefreq`                           | a sitemap source's change frequency (`always` … `never`)                                 |
| `.`           | `OgKind`                               | the Open Graph image kinds: `site`, `page`, `product`                                    |
| `.`           | `Seo` (type)                           | one link of the SEO chain, what a route's `meta()` returns                               |
| `.`           | `resolveSeo`                           | runs the chain: defaults, static `seo`, `meta()`, tenant record, then the derived fields |
| `.`           | `alternates`, `localePath`             | hreflang URLs of a page and a path in one locale's mount; ordinary functions             |
| `.`           | `serializeJsonLd`                      | the escaper: a JSON-LD block as safe `<script type="application/ld+json">` text          |
| `.`           | `canonicalRedirect`                    | the 301 to the canonical URL, or `null`                                                  |
| `.`           | `robotsTxt`                            | `robots.txt` from crawler groups and sitemap links                                       |
| `.`           | `securityTxt`, `SecurityTxt` (type)    | `security.txt` (RFC 9116) from contacts, an expiry and the optional fields               |
| `.`           | `securityTxtResponse`                  | serves `/.well-known/security.txt` from the config, `301` from `/security.txt`           |
| `.`           | `SECURITY_TXT_PATH`                    | `/.well-known/security.txt`                                                              |
| `.`           | `headTags`, `HeadTag`, `HeadOptions`   | the whole `<head>` of a page from a resolved head: canonical, hreflang, OG, X, JSON-LD   |
| `.`           | `renderHeadTags`                       | those tags as escaped HTML, for a page written as a string (a Worker page)               |
| `.`           | `ogLocale`                             | a BCP 47 code as an Open Graph locale (`en` to `en_US`, `ar` to `ar_AR`)                 |
| `.`           | `breadcrumbListJsonLd`                 | the `BreadcrumbList` block of a page's trail                                             |
| `.`           | `webSiteJsonLd`                        | the `WebSite` block with its `SearchAction`                                              |
| `.`           | `organizationJsonLd`                   | the publisher's `Organization` block                                                     |
| `.`           | `webManifest`, `WebManifestInput`      | the text of `site.webmanifest`                                                           |
| `.`           | `writeIco`                             | `favicon.ico` bytes from PNG images                                                      |
| `.`           | `sitemapFiles`, `sitemapPage`          | walk sources' cursors into numbered files of at most 50,000 URLs                         |
| `.`           | `writeSitemap`, `writeSitemapIndex`    | the XML of a sitemap file and of the index                                               |
| `.`           | `SitemapSource` (type) and its friends | what gen writes into `#stackra/sitemap`                                                  |
| `./contracts` | `OgRenderer`, `OgCard` (type)          | the port that turns a card into PNG bytes                                                |
| `./contracts` | `OgFont` (type)                        | a font face a build passes instead of the fetched defaults                               |
| `./server`    | `renderOgImage`                        | the PNG of a card on a Node server or build, optionally in supplied faces                |
| `./server`    | `renderIconPng`                        | a site icon (the brand mark's SVG) as a square PNG of one size                           |
| `./worker`    | `SatoriOgRendererDriver`               | the `OgRenderer` driver of a Cloudflare Worker (`satori`)                                |

## The SEO chain

Every head is built in one order: the app's defaults (`SeoConfig`), the route's static `seo`, the route's `meta()`, then
the tenant's SEO record. A later link replaces an earlier one field by field; a route passes only what differs. The
canonical URL, the alternates, the site name and the Open Graph image are derived. A preview host or a sandbox tenant is
`noindex` whatever a link says. JSON-LD comes out of `resolveSeo` already escaped.

```ts
override meta({ data: { product }, site }: MetaContext<this>): Seo {
  return {
    title: product.seo.title ?? product.title,
    image: `${site.origin}/og/${OgKind.Product}/${product.slug}`,
    type: "product",
    jsonLd: [{ "@type": "Product", name: product.title }],
  };
}
```

## Configuration

```ts
import { OgKind, SeoConfig as BaseSeoConfig } from "@stackra/seo";

export class SeoConfig extends BaseSeoConfig {
  override titleTemplate = "%s · {siteName}";
  override robots: BaseSeoConfig["robots"] = { "*": { allow: ["/"], disallow: ["/store?q="] } };
  override sitemapPageSize = 5_000;
  // an override of `og` restates the whole object, `fontTimeout` (a Duration, 5 s by default) included
  override og: BaseSeoConfig["og"] = { ...new BaseSeoConfig().og, cacheSeconds: 3_600 };
}
```

## security.txt

A site tells security researchers where to report a vulnerability in `/.well-known/security.txt` (RFC 9116). Set the
contacts in the configuration; the file is served only when at least one contact is set (RFC 9116 requires one), so a
site that sets none answers 404.

```ts
export class SeoConfig extends BaseSeoConfig {
  override securityTxt: BaseSeoConfig["securityTxt"] = {
    contact: ["mailto:security@acme.test", "https://acme.test/security/report"],
    expiresInDays: 180,
    encryption: ["https://acme.test/.well-known/pgp-key.asc"],
    acknowledgments: [],
    policy: ["https://acme.test/security/policy"],
    hiring: [],
    preferredLanguages: ["en", "ar"],
  };
}
```

Serve it from the resource route or the Worker's fetch handler, before the page routes:

```ts
const answer = securityTxtResponse(request.url, ctx.config(SeoConfig).securityTxt);
if (answer) return answer;
```

- `Expires` is the request time plus `expiresInDays` (1 to 365, default 180), rounded up to midnight UTC, so the file
  never goes stale while the site is up, every request of one day gets the same bytes, and a copy cached for the day
  never outlives its own date.
- `Canonical` is the site's own well-known URL on an `https` origin; a local `http` host writes none.
- `/security.txt` answers `301` to the well-known path; every other path answers `null`, so the caller falls through.
- Contacts are `mailto:`, `https://` or `tel:`; every other URL is `https://`. A value with a line break is refused at
  config build and again when the file is written, so a configured value cannot add a field.

## Sitemaps

A source answers one cursor page (or everything, when its query has no cursor); `sitemapFiles` counts each source and
`sitemapPage` gathers one file's window, so no file passes 50,000 URLs or 50 MB. Page 1 of an empty source is a valid
empty sitemap; a page past the end is `null` (answer 404).

## The head of a page

`headTags` turns a resolved head into every tag a page needs, in one order: title, description, robots, the canonical
link, hreflang alternates, Open Graph (with `og:locale`, its alternates and the image's size, type and alt text), the
X card (large image when there is an image), `theme-color` for light and dark, and the JSON-LD blocks. A React Router
`meta()` export maps the list to descriptors; a page written as a string calls `renderHeadTags`.

```ts
const seo = resolveSeo([defaults, page], { name, canonical, alternates, image, indexable: true }, config);
const head = renderHeadTags(
  headTags(seo, {
    locale: "en",
    image: { width: 1200, height: 630, alt: seo.title, type: "image/png" },
    themeColor: { light: "#F5F6F3", dark: "#0B0D0F" },
  }),
);
```

Structured data: `breadcrumbListJsonLd`, `webSiteJsonLd` (with its `SearchAction`) and `organizationJsonLd` return
plain blocks for the chain's `jsonLd`, which `resolveSeo` escapes. A site's install files: `webManifest` writes
`site.webmanifest`, `renderIconPng` (`./server`) draws the brand mark at 32, 180, 192 and 512 pixels, and `writeIco`
packs PNGs into `favicon.ico`.

## Open Graph images

`renderOgImage` (Node) and `SatoriOgRendererDriver` (Workers, through the `OgRenderer` port) render the same card:
the site's accent colours, the logo mark, the site name, the title and, on a product card, the product's picture. The
faces are Inter and Noto Sans Arabic, fetched once per isolate, unless the caller passes its own (`renderOgImage(card,
{ fonts })`): a build with no network sets the card in the design system's TTF files (`@stackra/tokens/fonts/raster/*`,
Geist and IBM Plex Sans Arabic) and names them in `card.typeface`. A page card can carry its `section` (a quieter line
above the title) and the site's `wordmark` (SVG paths, drawn in place of the logo and name). A Worker cannot compile WebAssembly from bytes, so it
uses the driver; `renderOgImage` reads the WebAssembly file and runs on Node only. Each default-font fetch goes through
`outboundFetch` of `@stackra/transport` (ADR 0260, amendment 2026-12-09) and waits `og.fontTimeout` (5 s by default, a
`Duration` above zero and at most five minutes): a hung font host is `request_timed_out`, an error status
`upstream_failed` or `upstream_refused`. `SatoriOgRendererDriver` takes it from `SeoConfig`; `renderOgImage` takes
`{ fontTimeout }` beside `{ fonts }`.
