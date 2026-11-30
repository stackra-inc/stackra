# Implementation Plan: clients: the hook runtime options hand-written hooks still need

**Spec**: `.agents/specs/sta-2944-hook-runtime-options/spec.md` · **Linear**: STA-2944 · **Date**: 2026-11-30

**Input**: Feature specification from `.agents/specs/sta-2944-hook-runtime-options/spec.md`

## Summary

The hooks over generated refs gain the six runtime options. Writes: `runAction` refreshes `invalidates` plus what
`refreshFrom` reads from the answer, through `refreshQueries`, which keys a ref by its prefix and a `queryTarget` by
`[Query.key, input]` and, batched, coalesces one turn's writes per `QueryClient`; `refreshOn: settled` refreshes a
failed call's declared queries; `useAction` calls `onSettled` after each run. Reads: the observer options of
`useQuery` and `useInfiniteQuery` move into `queryObserverOptionsOf` and `infiniteObserverOptionsOf`, which add the
caller's `ReadPolicy` (`networkMode`, `retry`, `retryDelay`, through `fetchPolicyOf`) and, for `useQuery`,
`initialData`. `useLazyQuery` fetches on a press through `lazyFetch` (`QueryClient.fetchQuery`) into the same cache.

## Technical Context

- **Language**: TypeScript (ESM), zod 4, TanStack Query core, React 19
- **Members**: `packages/application/clients`
- **Testing**: vitest in `src/**/__tests__/` against a real `QueryClient` and observers (type assertions with
  `@ts-expect-error` and `expectTypeOf`, checked by `tsc`)
- **Storage**: none
- **Runtime target**: every web and native screen that reads or writes through a generated client
- **Depends on**: none

## Constitution Check

| Law                                   | Result | Note                                                      |
| ------------------------------------- | ------ | --------------------------------------------------------- |
| Boundaries (tier direction, ADR 0003) | PASS   | no new import across members                              |
| Secrets (ADR 0009)                    | N/A    | none                                                      |
| Security                              | PASS   | no option names a tenant or scope; keys unchanged         |
| HTTP and events                       | PASS   | no route change; the transport mints the Idempotency-Key  |
| Tenancy                               | PASS   | unchanged: tenant and scope from the session              |
| Delegation                            | PASS   | Claude only                                               |
| Not built yet (ADR 0011)              | N/A    | none                                                      |
| Test placement (ADR 0022)             | PASS   | tests in `__tests__/` beside each file                    |
| Versions and catalogs                 | PASS   | one changeset (clients minor)                             |
| Deploy modes (ADR 0076)               | PASS   | same in all three                                         |
| Licence tier (ADR 0077)               | PASS   | free, MIT                                                 |
| Docs and ADRs                         | PASS   | implements ADR 0079 and ADR 0260 decision 4; docs updated |

## Deploy modes

| Mode       | Behaviour                         |
| ---------- | --------------------------------- |
| SaaS       | the options apply on every client |
| On-prem    | the same                          |
| Air-gapped | the same                          |

## Correctness properties

- **P-001**: `useAction.run` awaits `runAction`, then `onSettled({ input, result })` or `onSettled({ input, error })`, then resolves or rethrows — Validates: AC-001
- **P-002**: after an answer, `runAction` refreshes `[...invalidates, ...refreshFrom(answer, input)]`; `keyOf(queryTarget(Q, i))` equals `[Q.key, i]` — Validates: AC-002
- **P-003**: on a failure that is not queued, `runAction` refreshes `invalidates` iff `refreshOn === settled`; a queued run returns before any refresh — Validates: AC-003
- **P-004**: batched `refreshQueries` calls on one client before the flush share one `invalidateQueries` per distinct key — Validates: AC-004
- **P-005**: `lazyFetch` is `client.fetchQuery({ queryKey: [Q.key, input], staleTime: 0 unless reuseCached, ...fetchPolicyOf(options), retry: options.retry ?? false })`; `useLazyQuery` renders without sending — Validates: AC-005
- **P-006**: `queryObserverOptionsOf` passes `initialData`, `initialDataUpdatedAt` and the mapped `networkMode` through — Validates: AC-006
- **P-007**: `fetchPolicyOf` sets `retry` and `retryDelay` only when given, and both observer builders and `lazyFetch` spread it last — Validates: AC-007

## Architecture overview

Gen writes refs; the hooks are generic over them, so a "generated hook" is `useQuery(Ref, input, options)`. Each
option is typed from the ref (`RefInput`, `RefOutput`) and maps onto TanStack Query core, which the hooks already use,
so no new runtime is introduced. Writes keep the existing rules: the transport mints the Idempotency-Key, a call is
queued only after a network failure, and a queued call refreshes nothing.

## Components and responsibilities

- `NetworkMode`, `RefreshMoment` (clients, contracts enums): the two option codes.
- `QueryTarget`, `queryTarget`, `QueryRetry`, `QueryRetryDelay`, `ReadPolicy` (clients, core): the option types.
- `refreshQueries` (clients, core functions): keyed and batched invalidation.
- `runAction` (clients, core functions): `refreshFrom`, `refreshOn`, `batchRefresh`.
- `useAction`, `UseActionOptions`, `ActionSettlement` (clients, react/action): `onSettled`, the typed options.
- `fetchPolicyOf`, `queryObserverOptionsOf`, `useQuery`, `UseQueryOptions` (clients, react/query).
- `infiniteObserverOptionsOf`, `useInfiniteQuery`, `UseInfiniteQueryOptions` (clients, react/infinite-query).
- `lazyFetch`, `useLazyQuery`, `UseLazyQueryOptions`, `UseLazyQueryResult` (clients, react/lazy-query).

## Files and folders

```text
packages/application/clients/src/contracts/enums/network-mode.enum.ts
packages/application/clients/src/contracts/enums/refresh-moment.enum.ts
packages/application/clients/src/core/types/query-target.type.ts
packages/application/clients/src/core/types/query-retry.type.ts
packages/application/clients/src/core/types/query-retry-delay.type.ts
packages/application/clients/src/core/types/read-policy.type.ts
packages/application/clients/src/core/functions/query-target.function.ts
packages/application/clients/src/core/functions/refresh-queries.function.ts
packages/application/clients/src/core/functions/run-action.function.ts
packages/application/clients/src/react/action/
packages/application/clients/src/react/query/
packages/application/clients/src/react/infinite-query/
packages/application/clients/src/react/lazy-query/
packages/application/clients/src/native/query/use-query.ts
packages/application/clients/src/{contracts,core,react,native}/index.ts
```

## Testing strategy

- `refresh-queries.function.test.ts`: ref and input keys; only the targeted input goes stale; a covered input is
  dropped; one turn's batched calls share one invalidation per key; unbatched calls do not.
- `run-action.function.test.ts`: `refreshFrom` with answer and input; `refreshOn` settled vs success on a refusal; a
  queued call refreshes nothing; batched runs share one refresh; `refreshFrom` typed by the output.
- `use-action.test.tsx`: `onSettled` after the refresh with the result; with the refusal while `run` still rejects; a
  throwing callback rejects `run`; `refreshFrom` and settled refreshes reach the cache.
- `query-observer-options-of.function.test.ts`: `initialData` renders without a fetch and is dated; `networkMode`
  always vs the paused default offline; `retry`/`retryDelay` and `retry: false` over the cache default; types.
- `infinite-observer-options-of.function.test.ts`: a failed next page retried with its cursor, pages kept;
  `retry: false`; `networkMode` always offline.
- `lazy-fetch.function.test.ts` and `use-lazy-query.test.tsx`: cache key; every press fetches unless `reuseCached`;
  concurrent presses share a request; retry only when asked; offline with `always`; nothing on render; refusal; types.
- Revert checks: each behaviour reverted alone (runAction, batching, onSettled, query options, infinite options, lazy
  options) fails its tests.
