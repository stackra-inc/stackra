---
"@stackra/app": minor
"@stackra/iam": minor
"@stackra/gen": minor
"@stackra/cli": minor
---

The seeded dev user of `stackra dev` now holds a role, so its dev token reaches a service's actions once
`AccessControl` is bound to IAM instead of answering 403 (STA-2810). `stackra dev` names the user in the dev key set
(`stackra_dev_user`); `devSignInUser` (`@stackra/app/server`) answers it only where the one
environment reader answers `dev` and refuse the dev keys anywhere else; `seedDevOwner` (`@stackra/iam`) writes that
user an owner-at-root policy snapshot (version 1, never replacing a held one); gen's boot of a service that runs
`@stackra/iam` and `@stackra/app` seeds it once the database is connected.

Compatibility: additive. Deployed services boot as before (no dev keys, so no dev user and no seed); a dev key set
without `stackra_dev_user` seeds nothing.
