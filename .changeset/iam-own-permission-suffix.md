---
"@stackra/iam": minor
"@stackra/actions": minor
---

The `.own` permission suffix is enforced (STA-3980, ADR 0208 amendment of 2026-12-09). A role that holds `<permission>.own` and not `<permission>` passes the permission step (reason `own`), `ctx.authorize(record)` allows only a record whose `ownerId` is the caller's (the user a service or an agent acts for; a record with no owner is refused, reason `not_owner`), and every read of the permission's model in the call is narrowed to `ownerId = caller` by the read filter, or to no record when that model has no `HasOwner`. A deny still beats it. New: `ownPermission(permission)`, `OWN_SUFFIX`, `AccessReason.Own` and `AccessReason.NotOwner`, `CheckOptions.owner`, `AccessExplanation.own`, and `ExtensionContext.permission` (the call's permission, on every action and query context).
