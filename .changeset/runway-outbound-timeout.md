---
"@stackra/runway": minor
---

Every provider driver's HTTP call (the App Store Connect, Google Cloud, Google Play, Firebase, Expo, Sentry, ZITADEL, Infisical, Pigsty and Cloudflare API drivers, the Cloudflare Workers and Workers for Platforms providers' smoke and API calls, the Encore Cloud `/readyz` probe, the GitHub OIDC proof and the preview server's API proxy) now goes through `outboundFetch` by way of the new `providerFetch(name, timeout?)`, so a provider that never answers fails the step as `request_timed_out` instead of holding the deploy job (ADR 0260, amendment 2026-12-09, STA-3923).

New `RunwayConfig` fields: `providerTimeout`, default `30s` (one provider API call or smoke request, for its response headers; above the ordinary 10 s because a deploy-time write is slower than a read), and `uploadTimeout`, default `60s` (one Workers for Platforms API call; it replaces the driver's `timeoutMs = 60_000`). Both are a duration above zero and at most five minutes. `proveGithubJob` takes an optional `timeout`.

Upgrade note: a driver's `fetch` field still replaces the HTTP call (a test's fake keeps working), but the default now sends one `Request` to the global `fetch` instead of `(url, init)`, and `CloudflareWorkersForPlatformsDriver.timeoutMs` is gone: set `uploadTimeout` in the runway configuration instead.
