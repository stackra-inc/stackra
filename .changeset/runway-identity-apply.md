---
"@stackra/runway": minor
"@stackra/infra-identity": patch
---

`stackra runway identity <plan|apply> <environment>` bootstraps the identity provider (self-hosted ZITADEL) from the
root runway's `providers.zitadel.bootstrap` block (STA-3856, gap G2 of the identity staging plan).

- `apply`, in a proved CI job, finds or creates the organisation and the project, each OIDC app (a `bff` is a
  confidential web client with a client secret, a `native` app a PKCE client), the admin machine user with its instance
  roles (`org_manager` by default) and personal access token, and the auth-events Actions v2 target with its event
  executions. A second run issues nothing; drifted callbacks and the events endpoint are brought in line, and an admin
  token that expires within 30 days is renewed. `--rotate` issues every secret again.
- Every value the IdP issues goes into the vault by name, never into a log: the project id as
  `STACKRA_BEARER_AUDIENCE`, the client secret as `IDENTITY_BFF_CLIENT_SECRET`, the admin token as
  `IDENTITY_IDP_ADMIN_TOKEN` and the signing key as `IDENTITY_IDP_EVENTS_SIGNING_KEY` (each name can be changed). It is
  written to every `vault` location of the environments the instance serves. A consumer product's location lists only
  the names it needs, so a consuming product gets its copies in the same run. `--write` replaces the instance's
  `ref:identity.projectId.<instance>` values in `runway.yaml` with the project id.
- The bootstrap token is read from `STACKRA_ZITADEL_BOOTSTRAP_TOKEN`, and the vault through the `infisical` driver.
- New exports: the `IdentityProviderAdmin` port, `identityApplyPlan`, `IDENTITY_BOOTSTRAP_SETTINGS` and the types
  `IdentityApplyPlan`, `IdentityAppSpec`, `IdentityAppLive` and `IdentityEventsSpec` from `@stackra/runway`; and
  `applyIdentity` (the stage `stackra runway up` calls), `writeIdentityAudience`, `ZitadelIdentityProviderAdminDriver`,
  `MemoryIdentityProviderAdminDriver` and the types `ApplyIdentityOptions` and `IdentityApplyOutcome` from
  `@stackra/runway/node`.
- `@stackra/infra-identity` lets the `bootstrap` block through `providers.zitadel` unchecked.
