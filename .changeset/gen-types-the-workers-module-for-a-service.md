---
"@stackra/gen": patch
---

A service whose generated wiring lists a package's Workers driver (a lazy import of `@stackra/<package>/worker`) now
gets `.stackra/gen/cloudflare-workers.d.ts`, an ambient `cloudflare:workers` module declaring `env`. Inside the
monorepo the service's typecheck follows those imports to the package's source, whose `worker-binding` function imports
`env` from `cloudflare:workers`, and failed with TS2307 because each package declares that module for its own program
only (STA-2856).
