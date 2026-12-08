---
"@stackra/gen": patch
---

The generated wiring (`.stackra/gen/wiring.ts` and the Workers `wiring.worker.ts`) no longer lists or imports a model factory as a partner. A `Factory<M>` extends `@stackra/database/testing`, which loads Vitest, and its pair is registered by the generated test setup and the seed entry only (as `registerModelPartners` documents). With the factory in the runtime wiring, a server loaded Vitest at boot, and a new `stackra create --target workers` app stopped at `stackra dev` with "Disallowed operation called within global scope" from Vitest's fake timers (STA-3765).
