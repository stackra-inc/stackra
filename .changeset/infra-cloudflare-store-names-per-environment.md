---
"@stackra/infra-cloudflare": patch
---

`workerServiceResources` lists each environment's own Secrets Store names (STA-3796).

- Each name is resolved with `@stackra/runway`'s `secretsStoreNamesOf`: an `environments.<env>` override first, then
  `{environment}` replaced. So `storeSecrets` holds the names the deploy binds, never an unresolved template.
- A name that does not resolve for the environment is refused with a `RunwayInvalidError` naming the setting.
