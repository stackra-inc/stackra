# Feature Specification: clients: the hook runtime options hand-written hooks still need

**Feature Branch**: `figentra/sta-2944-hook-runtime-options`

**Created**: 2026-11-30

**Status**: Implementing

**Tier**: feature

**Approver**: CTO

**Linear**: STA-2944

**Clarifications status**: complete

**Input**: Academorix still writes some hooks by hand because the hooks over generated refs (`useQuery`,
`useInfiniteQuery`, `useAction` of `@stackra/clients/react`) could not express six runtime options: an `onSettled`
callback; a refresh set decided by the server's answer; a GET fired by a press instead of on mount; a read's
`networkMode` and `initialData`; retry for cursor lists; and request batching (writes landing in one turn sharing one
refresh, the hand-written `batchedRefresh`). The CTO's ruling on ACA-183 (2026-11-30, held group 6, "pending generator
option") asks for each, typed, keeping the existing idempotency and invalidation rules for writes. In Stackra a
generated client writes refs (`remoteQuery`, `remoteAction`), not per-endpoint hooks; the hooks are generic over those
refs, so the options belong on the hooks, typed by the ref.

### Sources

- STA-2944 (Linear); ACA-183 (the CTO's ruling of 2026-11-30, held group 6)
- ADR 0079 (TanStack Query core); ADR 0260 decision 4 (consumed actions and queries in a component); ADR 0059 (offline
  queue); ADR 0231 (snake_case codes); ADR 0305 (one declaration per file)
- `packages/application/clients/src/react/{query,infinite-query,action}/`,
  `packages/application/clients/src/core/functions/run-action.function.ts`; Academorix `endpoint-hooks.ts`
  (`onSettled` invalidation) and `batched-refresh.ts` (one refresh per turn), the shapes being replaced

## Impact

- **Apps touched**: none (`apps/docs` pages `clients-and-tools.mdx` and `clients-and-tools.ar.mdx` only)
- **Services touched**: none
- **Packages touched**: `@stackra/clients` (packages/application/clients)
- **Public contract change**: additive. `UseActionOptions` becomes `UseActionOptions<A extends ActionRef = ActionRef>`
  with `refreshFrom`, `refreshOn`, `batchRefresh` and `onSettled`; `invalidates` widens from `QueryRef[]` to
  `QueryTarget[]`. `UseQueryOptions` becomes `UseQueryOptions<T = unknown>` with `initialData`,
  `initialDataUpdatedAt`, `networkMode`, `retry` and `retryDelay`; `UseInfiniteQueryOptions<P>` gains `networkMode`,
  `retry` and `retryDelay`. New hook `useLazyQuery` (`./react`, `./native`) with `UseLazyQueryOptions` and
  `UseLazyQueryResult`; new `ActionSettlement`. New enums `NetworkMode` and `RefreshMoment` (`./contracts`); new
  `queryTarget`, `QueryTarget`, `QueryRetry`, `QueryRetryDelay` and `ReadPolicy` (`.`).
- **Cross-service events**: none
- **Tenancy and data**: none; no option names a tenant or scope, and keys stay `[Query.key, input]`
- **Security and privacy**: none; `initialData` is the caller's own copy, written only to the in-memory cache
- **Secrets**: none
- **ADR needed**: no; implements ADR 0079 and ADR 0260 decision 4 as written
- **New dependencies**: none
- **Deploy modes**: the same in all three
- **Licence tier**: free (MIT, this repo)
- **UI surfaces**: none
- **Docs to update**: `apps/docs/src/docs/clients-and-tools.mdx` and `clients-and-tools.ar.mdx`;
  `packages/application/clients/README.md`; the docblocks of `useQuery`, `useInfiniteQuery`, `useAction`,
  `runAction` and each new file; one changeset
- **Lane**: full
- **Change risk**: R1 (every existing call keeps its behaviour: each option is off when unset)

## Compatibility and migration

- Additive: every call that typechecked before still does and behaves the same. `UseActionOptions` and
  `UseQueryOptions` without a type argument still name the options of any hook.
- A hand-written G6 hook moves to the generic hook with the matching option: `onSettled: () => qc.invalidateQueries(...)`
  becomes `invalidates` with `refreshOn: RefreshMoment.Settled`; a refresh read from the answer becomes `refreshFrom`;
  `batchedRefresh` becomes `batchRefresh: true`; a press-fired GET becomes `useLazyQuery`; `initialData` and
  `networkMode` move as they are (`offlineFirst` is spelt `NetworkMode.OfflineFirst`).
- Gen: unchanged. A generated client emits refs, and the options are per hook call, so the generated trees and their
  goldens do not change.
- Semver: minor for `@stackra/clients`.

## Risks

- `batchRefresh` flushes on the next macrotask (`setTimeout(0)`), so a batched write resolves one task later than an
  unbatched one. Writes that settle further apart than one turn refresh separately, which is the safe side.
- `onSettled` that throws rejects the run with its own error (documented), so a failing toast cannot pass silently.
- Request batching here means sharing the refresh, not merging several GETs into one HTTP request: no producer
  route accepts a batch, and adding one is a gateway change outside the client hooks.

## Acceptance criteria

- **AC-001**: WHEN `useAction` is given `onSettled`, THE hook SHALL call it once after every run, after the run's
  refresh, with the input and either the result (answered or queued) or the error; a failed run SHALL still reject
  with its own error; a callback that throws SHALL reject the run with that error.
- **AC-002**: WHEN `useAction` is given `refreshFrom`, THE hook SHALL, after a call that answered, invalidate the
  targets it returns for the decoded answer and the input, typed by the action's output and input; a `queryTarget`
  SHALL invalidate only `[Query.key, input]`.
- **AC-003**: WHEN `refreshOn` is `settled`, a sent call that failed SHALL still invalidate `invalidates` before it
  rejects; with `success` or unset it SHALL invalidate nothing; a queued call SHALL invalidate nothing either way.
- **AC-004**: WHEN `batchRefresh` is true, writes that settle in the same turn SHALL share one invalidation per key.
- **AC-005**: `useLazyQuery(Query)` SHALL send nothing on render; `fetch(input)` SHALL send the query, cache the answer
  under `[Query.key, input]` and resolve it; every press SHALL fetch unless `reuseCached` and the answer is fresh;
  concurrent presses of one input SHALL share one request; a refusal SHALL reject `fetch`; nothing SHALL be retried
  unless `retry` says so.
- **AC-006**: `useQuery` SHALL write `initialData` (typed by the query's output) to the cache, dated by
  `initialDataUpdatedAt`, and SHALL honour `networkMode` (`always` fetches offline where the default pauses).
- **AC-007**: `useQuery`, `useInfiniteQuery` and `useLazyQuery` SHALL honour `retry` and `retryDelay`, overriding the
  cache default either way; a cursor list SHALL retry the failed page with its cursor and keep the loaded pages.

## Open questions

None.

## Status history

- 2026-11-30 → Clarified (the CTO's ruling on ACA-183, held group 6)
- 2026-11-30 → Planned (plan.md)
- 2026-11-30 → Tasked (tasks.md)
- 2026-11-30 → Implementing (built and tested on box 2; awaiting the CTO's approval)
