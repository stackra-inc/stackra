---
"@stackra/gen": patch
---

A service's own `HealthIndicator` drivers now join `/readyz` (STA-2877, ADR 0091 amendment of 2026-12-07). Gen binds
each `Driver(HealthIndicator)` a service declares as a contribution (ADR 0457), one binding per class, so the runtime's
`getAll(HealthIndicator)` lists it beside the packages' indicators and the probe route gen writes runs it. Before, such
a driver became a candidate of a `contracts.HealthIndicator` driver table, which `getAll` never lists, and two of them
with no selecting config could not be chosen at boot, so the observability guide's own readiness check never ran. A
package's own `HealthIndicator` driver is unchanged (still a candidate its tests pick); a Workers wiring binds only the
service indicators a Worker loads. Regenerate (`stackra gen`) a service that declares its own indicator.
