# Implementation Plan: clients and gen: a read addressed by two arguments is one generated query that waits for them

**Spec**: `.agents/specs/sta-2943-two-argument-reads/spec.md` · **Linear**: STA-2943 · **Date**: 2026-11-30

**Input**: Feature specification from `.agents/specs/sta-2943-two-argument-reads/spec.md`

## Summary

A read addressed by two arguments is one query: the record in the route path and the rest in the input. Gen already
writes the route path literal into each `remoteQuery`; the clients types now keep it (`QueryRef<I, O, Path>`), so
`QueryInput<Q>` lets exactly the route `:params` be `null` while the screen does not have them. `useQuery` builds its
observer options in one function, `queryObserverOptions`, which keys on `[key, input]` and keeps the query disabled
while `waitingParams` names a missing param. The server's `coerceQueryInput` reads an object field's JSON text, which
`httpCall` already sends, and `openApiOf` declares such a field with `content: application/json`. The `app-clients`
golden gains `ChannelStatsQuery` on `GET /app/channels/:channelId/stats` with a `filters` object.

## Technical Context

- **Language**: TypeScript (ESM), zod 4, TanStack Query core
- **Members**: `packages/application/clients`, `packages/runtime/app`, `packages/developer/gen`
- **Testing**: vitest in `src/**/__tests__/` (type assertions with `@ts-expect-error`, checked by `tsc`); gen golden
  fixtures under `__golden__/`
- **Storage**: none
- **Runtime target**: every app that reads a generated query; every service that serves a GET query
- **Depends on**: none

## Constitution Check

| Law                                   | Result | Note                                                                     |
| ------------------------------------- | ------ | ------------------------------------------------------------------------ |
| Boundaries (tier direction, ADR 0003) | PASS   | no new import across members                                             |
| Secrets (ADR 0009)                    | N/A    | none                                                                     |
| Security                              | PASS   | input still validated by the pipeline; the path param wins on the server |
| HTTP and events                       | PASS   | GET with path params and query fields; object fields as one JSON value   |
| Tenancy                               | PASS   | unchanged: tenant and scope from the session, never an argument          |
| Delegation                            | PASS   | Claude only                                                              |
| Not built yet (ADR 0011)              | N/A    | none                                                                     |
| Test placement (ADR 0022)             | PASS   | tests in `__tests__/`, goldens under `__golden__/`                       |
| Versions and catalogs                 | PASS   | one changeset (clients minor, app patch, gen patch)                      |
| Deploy modes (ADR 0076)               | PASS   | same in all three                                                        |
| Licence tier (ADR 0077)               | PASS   | free, MIT                                                                |
| Docs and ADRs                         | PASS   | amends ADR 0260 (2026-11-30)                                             |

## Deploy modes

| Mode       | Behaviour                                     |
| ---------- | --------------------------------------------- |
| SaaS       | a two-argument read is keyed, sent and served |
| On-prem    | the same                                      |
| Air-gapped | the same                                      |

## Correctness properties

- **P-001**: `QueryInput<Q>` widens exactly `PathParams<Path>` to `| null | undefined`, and is `RefInput<Q>` when the path is not a literal — Validates: AC-001
- **P-002**: `queryObserverOptions(...).enabled` is `(options.enabled ?? true) && waitingParams(query, input).length === 0`, and a subscribed observer sends no request while it is false — Validates: AC-002
- **P-003**: `queryObserverOptions(...).queryKey` equals `[query.key, input]` — Validates: AC-003
- **P-004**: `coerceQueryInput` maps an object or record field's JSON-object text to the object and leaves any other text unchanged; `serveGuardedCall` spreads path params last — Validates: AC-004
- **P-005**: the generated tree for a member with a two-argument GET query equals the committed golden — Validates: AC-005

## Architecture overview

The hook is generic (`useQuery(Ref, input)`), so "named arguments" are the input's fields and gen writes no per-query
hook. The ref's type carries the route path literal from gen's output through `remoteQuery` into `useQuery`, where
`PathParams` turns it into the names that may wait. At runtime `waitingParams` reads the same names from
`query.endpoint.path` with the regular expression `httpCall` fills them with, so every call the hook lets through finds
its params.

## Components and responsibilities

- `PathParams<Path>`, `QueryInput<Q>` (clients, core types): the typing.
- `waitingParams` (clients, core functions): the missing route params of an input.
- `queryObserverOptions` (clients, react/query): key, call and gate of one `useQuery`; `useQuery` (react, native) uses it.
- `QueryRef`, `QueryRefOptions`, `RemoteCallOptions`, `remoteQuery`, `queryRef`: carry `Path`.
- `coerceQueryInput` (app, server functions): object and record fields from JSON text.
- `openApiOf` (gen): object query parameters as `content: application/json`.
- Golden `app-clients`: `ChannelStatsQuery`, `ChannelStatsInput`, `ChannelStatsFilters`.

## Files and folders

```text
packages/application/clients/src/core/types/path-params.type.ts
packages/application/clients/src/core/types/query-input.type.ts
packages/application/clients/src/core/types/query-ref.type.ts
packages/application/clients/src/core/types/query-ref-options.type.ts
packages/application/clients/src/core/types/remote-call-options.type.ts
packages/application/clients/src/core/functions/waiting-params.function.ts
packages/application/clients/src/core/functions/remote-query.function.ts
packages/application/clients/src/core/functions/query-ref.function.ts
packages/application/clients/src/core/index.ts
packages/application/clients/src/react/query/query-observer-options.function.ts
packages/application/clients/src/react/query/use-query.ts
packages/application/clients/src/native/query/use-query.ts
packages/runtime/app/src/server/functions/coerce-query-input.function.ts
packages/developer/gen/src/core/functions/open-api-of.function.ts
packages/developer/gen/__golden__/app-clients/
```

## Testing strategy

- `waiting-params.function.test.ts`: missing, empty and present params; no route; a non-object input.
- `query-observer-options.function.test.ts`: under a real `QueryObserver` and the client fake: both arguments keyed
  and sent; nothing sent while the param waits, then a fetch when it arrives; `enabled: false` wins; type assertions
  for `QueryInput` (only the route param waits, the param stays named, a ref without a literal route is plain, a
  generated `remoteShape` input is typed).
- `use-query.test.tsx`: an answer cached under both arguments renders; a waiting param renders pending.
- `coerce-query-input.function.test.ts`: object and record JSON; non-object text left for the schema; a two-argument
  GET through `serveGuardedCall` with the path param winning.
- `open-api-of.function.test.ts`: an object query field (by `$ref` and inline) as `content`, arrays and scalars as
  `schema`.
- `golden.test.ts`: the `app-clients` tree.
- Revert checks: each behaviour change reverted alone fails its tests (or `tsc` for the types).
