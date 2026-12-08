---
"@stackra/runway": minor
---

Worker deploys pass every declared non-secret config value and retry transient platform errors (STA-3696).

- The Cloudflare Workers provider passes the member runway's `environments.<env>.vars` (a literal as written, a `ref:`
  value from the job's environment) and the target entry's `vars` at upload. A `vars` name with no value now stops the
  deploy before anything ships, naming it; a var where empty is a real value moves to the new `optionalVars` list
  (`REGISTRY_READ_ONLY` in this repository's root runway). A required `config` name of the member's manifest that no
  var, secret or store binding passes is printed as a warning.
- Every wrangler command retries a transient platform failure (`TRANSIENT_PLATFORM_ERRORS`: "listing containers
  failed", 5xx answers, internal errors, rate limiting, dropped connections) up to twice with backoff (`retryDelaysMs`,
  5 and 15 seconds), logging each retry with its reason; other failures are not retried and keep wrangler's message.
- New exports: `transientReasonOf`, `TRANSIENT_PLATFORM_ERRORS` and the type `TransientPlatformError`.
- A member runway var whose value is the bare `from-port` (the member's own dev origin) is refused outside dev, as a
  build refuses it, instead of being uploaded as the literal text `from-port`.
