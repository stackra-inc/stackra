---
"@stackra/ai-gateways": minor
---

New package `@stackra/ai-gateways` (ADR 0538 decisions 29 and 30, amendment of 2026-12-05): model gateways as
`@stackra/ai` `ModelProviderDriver`s. `./mock` answers from a script with no network; `./cloudflare` calls the
Cloudflare AI Gateway's compat endpoint over `fetch` and meters every call in millionths of a cent (the provider's usage, else a conservative estimate safe for Arabic), a cut stream included;
`./remote-step` runs a step on a remote worker over HTTP signed both ways with HMAC and a key id, each answer bound to
its request's single-use nonce, with replay caches on both sides. The `.` entry has the
provider-terms check (`checkProviderTerms`, `routesWithinTerms`: region, zero retention, minors, data class) and a
per-provider circuit breaker with half-open trials and timeouts over a stream's whole life, chained in a fallback order
by `createFallbackProvider`, which drops every member whose terms do not fit the call before calling anyone.
