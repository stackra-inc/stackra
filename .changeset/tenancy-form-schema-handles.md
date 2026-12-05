---
"@stackra/tenancy": minor
---

`MembersPage`'s invite dialog and `OrganizationPage`'s profile form validate through a schema handle
(`useSchemaForm`) instead of the browser's native checks (STA-3298). `./contracts` exports their shapes,
`TenantInviteInput` and `TenantProfileInput`: an empty or malformed email, an empty role, an empty name, language or
time zone, a malformed language tag and an unknown time zone are named on the field before any call, in the host's
new optional words (`labels.required`, `labels.emailInvalid`, `labels.localeInvalid`, `labels.timeZoneInvalid`), and a
server's `input_invalid` refusal puts its `fieldErrors` on the fields. `MemoryTenantMembersDriver` and
`MemoryTenantProfileDriver` refuse what breaks the shapes with `input_invalid`, as the server does. `TenantInviteInput` publishes the
same rules it runs and the OS action holds (email 3 to 254 characters with its pattern, `kind` as the new
`TenantMemberKind` enum); the schemas' messages are `tenancy::forms.*` keys with English and Arabic words; a refusal
that names no shown field shows the alert; and a stored `ar_SA` tag is read as `ar-SA` instead of blocking saves.
