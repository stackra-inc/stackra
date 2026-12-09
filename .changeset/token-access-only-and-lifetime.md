---
"@stackra/app": minor
"@stackra/identity": patch
"@stackra/runway": patch
---

The API takes access tokens only, of a bounded lifetime (ADR 0206, amendment of 2026-12-09; STA-3978, audit findings
F3, F5, F9 and F10). `verifyBearerToken` refuses a header `typ` other than `at+jwt` or `JWT`, any `crit` header, and a
token carrying `nonce`, `at_hash` or `c_hash` (an ID token). The new `BearerConfig.maxLifetimeSeconds` (default 43 200)
refuses a configured-issuer token whose `exp` minus `iat` is longer. The Workers boot refuses dev sign-in keys beside an
issuer on a public host (`refuseDeployedDevSignIn`), and runway refuses `STACKRA_DEV_ISSUER_KEYS` as a Worker var or
secret. `BffService.login` refuses a `scope` that is neither one of `IdentityConfig.scopes` nor an external provider's
selection (400). See the 0.38 upgrade note, "Tokens".
