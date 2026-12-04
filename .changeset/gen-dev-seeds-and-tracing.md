---
"@stackra/gen": minor
---

Module seeds at boot in `dev`, and the tracing driver wired from configuration (loop 1 of 4 Dec, A7/V7 and A8).

- A service with a database, `@stackra/app` and at least one seeder gets `#stackra/seeders` (the same list, in the same
  dependency order, as its seed entry) and a boot step that, only when the running environment is `dev`, imports it
  and calls `runDevSeeders` after the database connects and before the dev owner is seeded. Boot's options gain
  `seed?: boolean` there, and the seed entry passes `seed: false`, so `stackra db seed` runs only what it is asked for.
  `test`, `preview`, `staging` and `production` never seed at boot.
- A service that declares `@stackra/logger` and whose runway sets `config.logger.otlp.endpoint` in some environment
  gets `#stackra/tracing`: `withTracing(wiring)` binds the `Tracer` port to the logger's `otlp` driver (read from its
  manifest) and names the service after its manifest member, and the server entry hands `createApp` the wrapped
  wiring. The endpoint stays runway's, per environment; no host, URL or secret value is generated, and an environment
  without an endpoint (`dev` by default) sends nothing.

Compatibility: regenerate (`stackra gen`). Services without seeders or without a runway collector get the same files
as before.
