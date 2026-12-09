---
"@stackra/runway": minor
"@stackra/cli": minor
---

Runway provisions the self-hosted vault from `runway.yaml`, so nobody creates a vault project, folder or key by hand
(STA-3858, ADR 0525 amendment of 2026-12-09).

- A new `vault` section in the root runway names the project, the vault environment per runway environment
  (`production` → `prod` by default), extra folders, the machine identities and their roles, and each secret's source:
  `generate: <format>` (made once) or `from: { project, path }` (copied from the product that owns it).
- A `scope: platform` secret has one owner product and is copied into each of its `consumers`.
- `runway vault ensure <env>` creates the project (trying slugs the vault accepts), the environment, the folders and
  the identity memberships. `/runtime`, `/runtime/data`, `/runtime/deploy`, one folder per Worker member and each
  Figentra Data migrator folder are always created.
- `runway secrets ensure <env>` creates every missing declared secret and copies shared ones. It also copies each
  secret a Worker member binds through the Secrets Store into the store under its store name. It never overwrites,
  never deletes and never prints a value. `--names` lists what either command would create.
- Generator formats: `random-32`, `hmac-key`, `rotation-slot`, `key-set`, `key-id`, `password` and `literal`, in one
  registry (`SECRET_GENERATORS`).
- `stackra deploy --env <env>` runs the vault stage before the data step whenever services or Workers ship. A copy
  still blocked (its owner has not made it) stops the deploy before anything ships. A dry run lists the vault lines
  first.
- New exports from `@stackra/runway`: the ports `VaultProvisioner` and `SecretsStore`, `SecretFormat`,
  `SECRET_GENERATORS`, `VAULT_DEFAULTS`, `generateSecret`, `defaultGeneratorContext`, `vaultLayoutOf`,
  `provisionVault`, `ensureGeneratedSecrets` and `vaultChangeLine`, and their types.
- New exports from `@stackra/runway/node`: the drivers `InfisicalVaultProvisionerDriver`, `MemoryVaultProvisionerDriver`,
  `CloudflareSecretsStoreDriver` and `MemorySecretsStoreDriver`, plus `vaultPortsOf`, `deployVault` (the stage
  `stackra runway up` calls) and the types `DeployVaultOptions` and `DeployVaultReport`.
