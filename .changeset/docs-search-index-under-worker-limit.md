---
"@stackra/gen": patch
---

A generated docs site's search index now fits a Cloudflare Worker. The search route builds its own index: every page
keeps its title, description, URL and every heading, but each paragraph is cut to its first 240 characters and a page
keeps at most its first 24 paragraphs. The Stackra docs' full-text index was 34.3 MiB, over the 25 MiB a Worker serves,
so the first docs deploy failed with "Asset too large". The site's build now also fails, with the file's size, when the
index is still over 25 MiB, so the problem shows in the build rather than at deploy (STA-3773).
