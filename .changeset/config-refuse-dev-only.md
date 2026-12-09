---
"@stackra/config": minor
"@stackra/repo-checks": minor
"@stackra/actions": patch
"@stackra/iam": patch
"@stackra/identity": patch
"@stackra/media": patch
"@stackra/settings": patch
"@stackra/tenancy": patch
---

One way to say "this value runs in dev and test only" (ADR 0541, amendment of 2026-12-09; STA-3944).
`@stackra/config` adds `refuseDevOnly(key, fields)`, a zod `superRefine` callback, and `RUNNING_ENVIRONMENT_SCHEMA`,
the `environment` field it reads. In `preview`, `staging` and `production` a named field still on `memory` (or on the
values it lists, such as `ephemeral`) fails `buildConfig`, and so boot, with `ConfigInvalidError` naming the field,
what the value loses and the runway key to set. `@stackra/repo-checks` adds the `dev-only-defaults` rule
(`checkDevOnlyDefaults`, run by `pnpm validate`): a `memory` or `ephemeral` zod default must be named in a
`refuseDevOnly` call or listed in `DEV_ONLY_DEFAULTS_ALLOWED` with a reason; `DEV_ONLY_DEFAULTS_BASELINE` is the ratchet
of open gaps. The existing refusals of the actions, IAM, identity, tenancy and settings stores and the media scanner
now use the helper. Nothing they refuse changes; the message now reads `the memory driver keeps …` instead of
`the memory store keeps …`.
