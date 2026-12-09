---
"@stackra/tokens": minor
---

The stackra theme's regular and bold faces now ship as TTF too, under `@stackra/tokens/fonts/raster/` (`Geist-Regular.ttf`, `Geist-Bold.ttf`, `IBMPlexSansArabic-Regular.ttf`, `IBMPlexSansArabic-Bold.ttf`, SIL OFL), for renderers that read no WOFF2: the share cards a docs site renders at build time, PDFs and canvases (STA-3788). Browsers keep loading the WOFF2 files through `fonts.css`.
