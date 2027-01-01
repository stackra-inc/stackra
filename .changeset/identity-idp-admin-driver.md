---
"@stackra/identity": minor
---

`identity.idp_admin.driver` selects the `IdpAdmin` driver (`zitadel` by default, `memory` for local/mock auth), so a service does not need a hand-written `@Replaces(IdpAdmin)` driver.
