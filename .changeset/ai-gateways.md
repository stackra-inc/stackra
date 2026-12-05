---
"@stackra/ai-gateways": minor
---

New package `@stackra/ai-gateways` (ADR 0538 decisions 29 and 30, amendment of 2026-12-05): model gateways as
`@stackra/ai` `ModelProviderDriver`s. `./mock` answers from a script with no network; `./cloudflare` calls the
Cloudflare AI Gateway's compat endpoint over `fetch` and meters every call in whole cents, a cut stream included;
`./remote-step` runs a step on a remote worker over HTTP signed both ways with HMAC and a key id. The `.` entry has the
provider-terms check (`checkProviderTerms`, `routesWithinTerms`: region, zero retention, minors, data class) and a
per-provider circuit breaker with half-open trials and timeouts, chained in a fallback order by
`createFallbackProvider`.
