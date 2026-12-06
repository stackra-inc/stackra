---
"@stackra/cli": patch
---

`stackra new` in an app created before `stackra create` wrote `stackra.scope` no longer names its members in
`@figentra` (STA-2890): without `stackra.scope`, the scope of the root package's own name counts when it is not a
first-party scope (`@stackra`, `@stackra-pro`, `@figentra`), before the root runway's `product.key`. So `stackra new
service orders` in an app whose root package is `@acme/platform` writes `@acme/service-orders`. `--scope` and
`stackra.scope` still win, an invalid `stackra.scope` is still ignored, and a Figentra product repository (an unscoped
or first-party root package) keeps the ADR 0349 names.
