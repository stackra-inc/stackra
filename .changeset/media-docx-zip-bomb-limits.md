---
"@stackra/media": patch
---

`docxText`, and so the `document` text extractor, refuses a DOCX zip bomb before inflating it. The archive size (25 MiB), the entry count (5,000) and the inflated size `word/document.xml` declares (32 MiB) are checked from the central directory first, each a `RangeError` naming the ceiling; a header that lies low only truncates the text, because fflate sizes its output buffer by the declared size. `docxText(bytes, limits)` takes its own `DocxLimits`, and `DOCX_LIMITS` holds the defaults (STA-3979, F7 of the 2026-12-09 security audit).
