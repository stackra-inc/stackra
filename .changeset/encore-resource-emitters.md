---
"@stackra/gen": minor
"@stackra/contracts": minor
"@stackra/cache": minor
"@stackra/config": minor
"@stackra/filesystem": minor
---

A service's generated Encore app now declares the cache, secrets and buckets its runtime drivers use (STA-2935):
`stackra-encore/<member>/cache.ts` (a `CacheCluster` and its entries and sets keyspaces) when runway selects
`config.cache.driver: encore`, `secrets.ts` (one `secret()` per `@Secret` name) when runway selects
`config.secrets.store: encore`, and `buckets.ts` (one `Bucket` per `.bucket.ts` class). Their names are recorded and
locked in the manifest's `encore` section, and an existing app's names can be adopted with
`defineService({ encore: { cluster, keyspaces, buckets, secrets } })`. New runtime drivers run on them without importing
`encore.dev`: `encore` for `Cache` (`@stackra/cache/node`), `encore` for `SecretStore` (`@stackra/config`) and
`provided` for `EncoreBucket` (`@stackra/filesystem/node`, picked by `filesystem.encore.bucket`). A cache tag or cover set is never cut short of its longest live entry by a concurrent add, so `forgetTag` and
`forget` always find it. An adopted cache cluster states its eviction policy
(`cluster: { name, evictionPolicy }`, new `EncoreCluster` and `EncoreEvictionPolicy` types), which gen declares and locks
beside the name, or is shared by several services of one app with `cluster: { name, declared: "elsewhere" }`, referenced
through `CacheCluster.named`; a bare cluster name is refused.
