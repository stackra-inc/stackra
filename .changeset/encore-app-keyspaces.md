---
"@stackra/gen": minor
"@stackra/contracts": minor
"@stackra/cache": minor
---

A converted Encore service keeps the app's own cache keyspaces beside the generated cache (STA-2949): a keyspace the
app declares itself (an `IntKeyspace` counter, idempotency keys, one-time codes) is listed in
`defineService({ encore: { keyspaces: { "<subject>": { name, cluster, declared: "elsewhere" } } } })` (new
`EncoreAppKeyspace` type), each on the cluster it names, evicting or `noeviction`. Gen never declares, renames or
refuses it as unknown; it is a manifest row with `declared: "elsewhere"` and its `cluster`, its key pattern locked like
any name and its cluster free to move. One on a generated subject, not declared elsewhere, or with a name Encore refuses
is `runtime_name_invalid`; two keyspaces with one key pattern on one cluster are `runtime_name_collision`.
`provideEncoreCache(member, operations)` now takes the member key and keeps one slot per member, so two members in one
process never share keyspace calls; the `encore` driver runs on the member the new `cache.encore.member` option names,
or on the only member that provided calls. Regenerate `stackra-encore/<member>/cache.ts` with `stackra gen`.
