---
"@stackra/runway": minor
---

Check a vault to Cloudflare Secrets Store sync before it runs (STA-3698).

- `runway secrets store-check [--names <file>]` reads the store secrets every Worker member binds
  (`service.secretsStore.secrets`) and the vault folder's names, checks every name against `^[a-z0-9_]+$`, checks that
  every required store secret is in the vault, prints one line per offending name (names only, never a value) and
  exits 1 on any finding, so the sync that follows never starts. A `targets.cloudflare-workers` block that does not
  parse fails the check too, naming each fault's path, so it never passes with no required secret read.
- A `service.secretsStore.secrets` store name in `runway.yaml` must match the same rule; `runway validate` names a
  trailing dot, a hyphen or an upper-case letter.
- New exports from `@stackra/runway`: `checkSecretsStoreSync`, `secretsStoreSyncLines`, `secretsStoreRequirementsOf`,
  `SECRETS_STORE_NAME_PATTERN`, `SECRETS_STORE_NAME_RULE` and the types `SecretsStoreRequirement` and
  `SecretsStoreSyncReport`.
