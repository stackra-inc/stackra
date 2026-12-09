---
"@stackra/container": minor
"@stackra/gen": minor
"@stackra/database": minor
"@stackra/cli": minor
---

Optional dependencies are explicit (ADR 0294, amendment of 2026-12-09, STA-3985). A constructor parameter typed
`Optional<T>` (new in `@stackra/container`) asks for `T` when the container binds it and for `undefined` when it does
not, instead of failing the boot with `UnresolvedPortError`.

- `@stackra/container`: `Optional<T>`, `optional(token)` (the interned wiring token, which also wraps
  `named(Port, "x")`), `OptionalToken` and `DependencyToken` (the type of a `deps` entry). The container builds an
  `optional(T)` dependency with the instance when it binds `T`, else with `undefined`; a bound one that fails to build
  still throws. `container.get(optional(T))` answers `T | undefined`.
- `@stackra/gen`: reads `Optional<T>` as an optional token, prints `optional(T)` in the wiring, the seed list and the
  test setup, and records `optional: true` in the manifest's `deps`. `port_unbound` never judges an optional port, and a
  port every class reaches only as `Optional<T>` that a Worker cannot load is left out of the Workers wiring with no
  `worker_driver_not_loadable` refusal. A TypeScript `?` alone stays required, and gen warns
  `optional_dependency_unmarked` until it is written `Optional<T>` or loses its `?`. A call made only through
  `Optional<Client>` is listed in the graph's `optionalCalls`, and the system graph marks that call edge `optional`.
- `@stackra/database`: a seeder's constructor tokens may be optional (`SeederEntry.deps`, `seederOf`,
  `registerSeederDeps`).
- `@stackra/cli`: the architecture map labels an optional call edge `client call (optional)`.
