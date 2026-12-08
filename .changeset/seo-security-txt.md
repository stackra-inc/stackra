---
"@stackra/seo": minor
---

Serve `/.well-known/security.txt` (RFC 9116) from `@stackra/seo` (STA-3552). `SeoConfig` gains a `securityTxt` field
(contacts, `expiresInDays`, encryption, acknowledgments, policy, hiring and preferred languages; no contact by default,
so nothing is served until a site sets one). `securityTxt()` writes the text and refuses a value that would add a field
or has the wrong scheme; `securityTxtResponse()` answers the well-known path with `text/plain; charset=utf-8`, a rolling
expiry at midnight UTC and the site's canonical URL, and redirects the legacy `/security.txt` with a `301`.
