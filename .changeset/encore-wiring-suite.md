---
"@stackra/gen": minor
---

Every service that runs as a generated Encore app now gets a thin wiring suite (ADR 0182 decision 3, STA-2838). Gen
writes `.stackra/tests/encore-wiring.test.ts` and `.stackra/vitest.wiring.config.ts` for a service with its Encore
service declaration, no authored `src/main.ts`, and `vitest` and `@stackra/vitest-config` declared. The suite checks the
wiring only: the service and its name, the boot from the root module, every generated endpoint, CronJob, topic and
subscription, the service database with each model table migrated, and every raw route `api.ts` declares (its CORS
preflight is 204; a route no anonymous caller may reach refuses a call without a credential, and one whose bearer token
does not verify, before it runs: 401 or 403 `request_refused`, or 429 `rate_limited`). The routes come from the same list
`api.ts` is written from (`encoreAdapterTargets`, hosted packages included). In typed mode (STA-2934) an action or query
sits behind the gateway and the app's auth handler, so the suite checks it as an exported endpoint and probes only the
raw controllers. The suite sends no valid credential, so it changes no data, and loads the service's generated
environment and database files before the server app. `@stackra/gen` exports `ENCORE_WIRING_TEST`,
`ENCORE_WIRING_CONFIG` and `emitEncoreWiringTest`; the generated `api.ts` is unchanged.
