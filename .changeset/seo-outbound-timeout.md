---
"@stackra/seo": minor
---

The Open Graph font fetch goes through `outboundFetch` of `@stackra/transport` (ADR 0260, amendment 2026-12-09) instead of `AbortSignal.timeout`. `SeoConfig.og` gains `fontTimeout`, a `Duration` above zero and at most five minutes, default `PT5S` (the wait the fetch always had). `SatoriOgRendererDriver` now takes `SeoConfig` in its constructor and passes `og.fontTimeout` on; `renderOgImage` takes an optional `{ fontTimeout }` beside `{ fonts }`. A font host that hangs ends as `request_timed_out`, and an error status, which used to throw a raw `Error` ("answered HTTP 503"), is the catalogued `upstream_failed` or `upstream_refused`. Upgrade note: a host that overrides `og` as a whole object in its `SeoConfig` adds `fontTimeout` (or spreads the base value); code that constructs `SatoriOgRendererDriver` by hand passes the config (STA-3923).
