---
"@stackra/gen": patch
---

A generated docs site's search index now leaves room under a Cloudflare Worker's 25 MiB file limit. The index builds no sort tables (Fumadocs ranks results by relevance and never sorts by a field; the tables were a quarter of the file) and keeps a page's first 8 paragraphs instead of 24, each still cut to 240 characters, beside its title, description and every heading. Measured on the Stackra docs' pages, the index drops from 19.7 MiB to 9.0 MiB, and searches in English and Arabic find the same top pages. The build also deletes `api/search.data`, the copy of the index React Router prerenders for a fetcher, which the search dialog never reads, fails when any built file is 25 MiB or more rather than the index alone, and logs the index's size in every build (STA-3773).
