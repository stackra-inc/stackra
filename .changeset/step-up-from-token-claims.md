---
"@stackra/actions": minor
"@stackra/app": minor
"@stackra/identity": patch
"@stackra/privacy": patch
"@stackra/gen": patch
---

Step-up measures the person behind the call (ADR 0406, amendment of 2026-12-09; STA-3978, audit finding F1).
`CallAuthenticator` now derives the call's assurance (`amr`, `auth_time` and the level `assuranceOf` gives under
`IdentityConfig.assuranceByMethod`) from the verified user token, or from a service's forwarded user token, and answers
it as `CallAuthData.assurance`; `serveGuardedCall` and `servedCallOptions` add it to the call options, and
`serveTypedCall` reads it back from the host's auth data (`authDataAssurance`). A user who stepped up now reaches
`stepUp` actions, which every user was refused before. The pipeline routes a `stepUp` action by caller
(`stepUpRoute`): a user, or a machine acting for a user, is measured; an agent runs only through a person's approval;
a job or the system is not asked; a service, API client, webhook or anonymous caller alone is refused `forbidden`
unless the action lists its kind in the new `stepUpExemptActors` option (`service`, `api_client` or `webhook` only,
beside a `stepUp` level). `identity.operator.bootstrap`, `identity.session.end_user`, `identity.login_policy.set` and
`privacy.hold.release` list `service`. See the 0.38 upgrade note, "Step-up".
