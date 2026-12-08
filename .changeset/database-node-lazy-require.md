---
"@stackra/database": patch
---

`@stackra/database/node` no longer calls `createRequire(import.meta.url)` at module load; `readMigratedSchema` (`stackra db diff`) makes it on its first call. The entry is also in a Workers service's bundle (its health indicator and drivers), where `import.meta.url` is undefined, so a new `stackra create --target workers` app stopped at `stackra dev` with "The argument 'path' must be ... an absolute path string. Received 'undefined'" (STA-3765).
