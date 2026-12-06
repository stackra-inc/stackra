---
"@stackra/cli": minor
---

`stackra test --tier wiring` runs a service's generated wiring suite (ADR 0182 decision 3, STA-2838). In a service it
generates, delivers the pinned engine (as `dev` does), then starts the engine's test run with `STACKRA_TEST_TIER=wiring`;
the `stackra test` that run starts reads the tier from that variable, skips gen, and runs Vitest with
`.stackra/vitest.wiring.config.ts` inside the runtime. At the workspace root it runs `turbo run test:wiring` (a new
uncached task). `stackra new service` writes a `test:wiring` script. It needs Docker. `STACKRA_TEST_TIER` counts only
inside the engine's test run: anywhere else `stackra test` refuses it, a run that carries it never starts a second test
run, and a test run that exits 0 without the inner run having started the suite fails. The outer test run is local-only
(the id `""` in `encore.app` while it runs, gen's file put back afterwards), so the tier needs no login to the engine
vendor's cloud.
