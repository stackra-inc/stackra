---
"@stackra/container": patch
---

`Wiring.platform` now accepts `Container` itself, as a binding's `deps` already did (STA-2877). Gen lists `Container` in
a member's `platform` when one of its classes injects the container (a readiness check that runs the actions pipeline
in a request container, for one), and `Container`'s constructor is private, so it is no `AnyClass`: the generated
`satisfies Wiring` failed with TS2322 in the service's typecheck. Nothing else changes; the container still registers
itself and never binds `Container`.
