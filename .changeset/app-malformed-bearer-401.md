---
"@stackra/app": patch
---

`CallAuthenticator` resolves the `JsonWebKeys` key source only once a bearer token is well formed, so a malformed token
is refused with 401 (`BearerTokenInvalidError`) even where no key source is bound; it was a 500 from the missing driver
(STA-2838). `verifyCallToken` now takes any key source with a `find` method.
