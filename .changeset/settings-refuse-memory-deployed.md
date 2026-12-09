---
"@stackra/settings": patch
---

`SettingsConfig` now refuses a `memory` value store or revision store in a deployed environment, as `@stackra/tenancy`'s
stores do (ADR 0541, STA-3886). `settings.store` and `settings.revisions` default to `memory`, and nothing stopped
`preview`, `staging` or `production` from booting on them, which keeps every setting and its history in one process and
loses them on restart. Boot now fails with `ConfigInvalidError` naming the field: `the memory store keeps the stored
setting values ... select postgres (runway config.settings.store)`. `dev` and `test` keep `memory` as the default. The
environment is a new `environment` field, read from `STACKRA_ENVIRONMENT` only (a runway or test value cannot set it,
STA-2844), so a deployed environment must set `settings.store: postgres` and `settings.revisions: postgres` in its runway
values. `floors` is not refused. Its `registered_floor_guard` driver is node-only, so a Workers environment sets
`settings.floors: market_pack`; this is now written in the README and the field's docblock.
