---
"@stackra/runway": patch
"@stackra/cli": patch
"@stackra/gen": patch
---

The Workers target's service config defaults are one preset in Runway, and gen honours the `cloudflare` hosting
preset (ADR 0542, STA-3397).

`@stackra/runway`: `WORKERS_SERVICE_CONFIG` holds the drivers a service takes on Cloudflare Workers, by config key:
queues and the broker on `cloudflare_queues`, the database through `hyperdrive`, locks and the shared cache on
`durable_object`, and the edge guard's nonce store on `cache`, so a replayed nonce is refused in every isolate.

`@stackra/cli`: `stackra create --target workers` writes that preset into each deployed environment's
`defaults.service.config` instead of a list of its own, so the edge nonce store and the Durable Object cache are set
too. Each stays a value in `runway.yaml`.

`@stackra/gen`: under `hosting: cloudflare`, a deployed environment (preview, staging, production) that writes no
`destinations` block is a Workers environment, as Runway resolves it. Before this gen saw only environments that named
`cloudflare-workers` themselves, so an app made with `--target workers` got Workers files only for those.
