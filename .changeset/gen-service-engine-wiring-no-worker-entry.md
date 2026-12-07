---
"@stackra/gen": patch
---

A service's engine wiring (the one Node runs) no longer lists a declared package's `./worker` driver candidates
(STA-2877). Those entries import `cloudflare:workers`, so a service that declared `@stackra/database`, `@stackra/cache`
or `@stackra/queue` failed its typecheck with TS2307 once those packages shipped Workers drivers. The Workers wiring
(`wiring.worker.ts`) still lists them, and a worker member's wiring keeps them. Regenerate (`stackra gen`) such a
service.
