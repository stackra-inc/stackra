---
"@stackra/seo": minor
---

Every surface can now write a complete page head from the SEO chain instead of hand-written tags (STA-3788). `headTags` turns a resolved head into the title, description, robots, canonical and hreflang links, Open Graph (with `og:locale` and its alternates and the image's size, type and alt text), the X large-image card, `theme-color` for light and dark, and the JSON-LD blocks; `renderHeadTags` writes them as escaped HTML for a page built as a string. New builders: `breadcrumbListJsonLd`, `webSiteJsonLd` (with its `SearchAction`), `organizationJsonLd`, `ogLocale`, `webManifest` (`site.webmanifest`) and `writeIco` (`favicon.ico` from PNGs); `./server` adds `renderIconPng`, the brand mark as a square PNG. Share cards: `renderOgImage(card, { fonts })` sets a card in supplied faces with no font fetch, and a card can carry its `section` line, the site's `wordmark` and the `typeface` its fonts name (`OgFont` type in `./contracts`).
