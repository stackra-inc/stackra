---
"@stackra/cli": patch
---

Five fixes the unit tests on main found (STA-2705). `stackra test --coverage` now reaches the run: the command
declared `--tier` and `--target` only, so the console refused `--coverage` before the body that reads it ran. `stackra
gen --json` reports every file a member wrote over the manifest pass and every round, not only the last round's (which
was often none), and counts the service runtime's files the same way. A tenant-owned model added to a service that
runs `@stackra/tenancy` also declares `@stackra/scope`, which tenancy depends on and gen wires, and
`@stackra/entitlements`, through which gen registers the scope tree's entitlement, so the next `stackra gen --strict`
passes instead of refusing `generated_dependency_missing`. The new-service scaffold's `quality` catalog pins
`@vitest/coverage-v8` at 5.0.5, the version of `vitest` beside it. The service-only refusal of the engine-prepare
command now names the folder to run it from rather than the command, which stays off the surface (A45).
