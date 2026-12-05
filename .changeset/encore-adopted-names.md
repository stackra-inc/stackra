---
"@stackra/gen": minor
"@stackra/contracts": minor
---

Lock each Encore resource name of a service in its manifest and let a converted service adopt an existing Encore app's
names (STA-2933). The manifest gains `encore.resources` (service, database, topics, subscriptions, CronJobs, buckets,
each with its subject, class and name) and `stackra gen --check` fails with `identity_changed` when a locked name
changes, unless the class carries `@Renamed(<the locked name>)`. `defineService({ encore })` (new `EncoreNames` type)
adopts the names an existing Encore app already uses and `paths.prefix`, the root of the derived routes in place of
`/<area>`; `encore` must be written inline (a reference such as `encore: NAMES` is refused, never dropped), and a
`defineService` argument that is not static data (a shorthand `{ encore }`, a spread, a reference) or an adopted name
written as a reference is refused rather than read as no names; unknown
keys, names Encore refuses and collisions are refused (`runtime_name_unknown`,
`runtime_name_invalid`, `runtime_name_collision`). Every Encore emitter names a resource through the new `encoreNameOf`,
so derived names are unchanged; regenerate a service's manifest once to record its section.
