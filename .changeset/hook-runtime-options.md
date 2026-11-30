---
"@stackra/clients": minor
---

The client hooks now take the runtime options hand-written hooks needed (STA-2944, ADR 0079). `useAction` gains
`refreshFrom` (queries the answer names), `refreshOn: RefreshMoment.Settled` (refresh after a failed call too),
`batchRefresh` (writes of one turn share one refetch per query) and `onSettled`; `invalidates` also takes one input
with `queryTarget(Query, input)`. `useQuery` gains `initialData`, `initialDataUpdatedAt`, `networkMode`, `retry` and
`retryDelay`; `useInfiniteQuery` gains `networkMode`, `retry` and `retryDelay`, retrying a failed page with its cursor.
New `useLazyQuery(Query)` fetches on a press into the same cache. New exports: `NetworkMode`, `RefreshMoment`
(`./contracts`), `queryTarget`, `QueryTarget`, `QueryRetry`, `QueryRetryDelay`, `ReadPolicy` (`.`), `useLazyQuery`,
`UseLazyQueryOptions`, `UseLazyQueryResult`, `ActionSettlement` (`./react`, `./native`). Every existing call keeps
its behaviour.
