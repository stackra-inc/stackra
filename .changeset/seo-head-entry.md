---
"@stackra/seo": minor
---

A new `./head` entry exports the page-head functions alone (`resolveSeo`, `headTags`, `renderHeadTags`, `ogLocale`, `serializeJsonLd` and the JSON-LD builders), so a Worker that writes its pages as strings carries no configuration class, container or schema library in its bundle (STA-3788). The Figentra Registry's browse pages and the static host's page now build their heads from it.
