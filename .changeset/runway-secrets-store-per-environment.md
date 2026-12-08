---
"@stackra/runway": minor
---

Resolve a Workers member's Secrets Store names per environment (STA-3796).

- A `service.secretsStore.secrets` store name may carry `{environment}`: `billing_{environment}_stripe_key` binds
  `billing_staging_stripe_key` in staging and `billing_production_stripe_key` in production.
- `service.secretsStore.environments.<env>.secrets` renames a binding in one environment only. It may only rename a
  binding `secretsStore.secrets` lists, so every environment binds the same secrets.
- A map with neither binds as written in every environment, as before.
- `runway validate` fails when production would bind a store name whose `_`-separated parts name `dev`, `preview` or
  `staging`, and suggests the `{environment}` form.
- `runway secrets store-check --environment <env>` requires that environment's names. Without it, a member whose names
  vary is required once per deployed environment, and a missing line names the environment.
- New exports: `secretsStoreNamesOf`, `checkSecretsStoreEnvironments` and the type `SecretsStoreBinding`.
  `secretsStoreRequirementsOf` takes an optional environment, and `SecretsStoreRequirement` an optional `environment`.
