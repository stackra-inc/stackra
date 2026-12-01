---
"@stackra/app": patch
---

`serveTypedCall` answers the generic 401 when a call presented a credential that verified nobody, as the raw mode
does, instead of running it as a new anonymous visitor on an `auth: false` endpoint: an `Authorization` or
`Stackra-On-Behalf-Of` header that Encore dropped because the app's auth handler rejected it as `Unauthenticated` (or
returned no auth data), or auth data the host maps to no actor or to an anonymous one (STA-2947).
