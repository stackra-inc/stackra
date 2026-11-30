# Implementation Plan: gen: a declared read on POST is a query with a cached, keyed, refetchable client

**Spec**: `.agents/specs/sta-2942-post-read-queries/spec.md` · **Linear**: STA-2942 · **Date**: 2026-11-30

**Input**: Feature specification from `.agents/specs/sta-2942-post-read-queries/spec.md`

## Summary

Two checks refused a query off `GET`: `readCallOptions` when `Query({...})` loads, and gen's `checkEndpoints` from
source. Both now accept `POST` for a query (a body read) and keep refusing `PUT`, `PATCH` and `DELETE`, and an action on
`GET`. Nothing else had to change: gen's client emitter already chooses `remoteQuery` by kind, the Encore emitter
already serves any declared method, `httpCall` already sends a non-`GET` input as a JSON body, the pipeline already
runs a query read-only without an Idempotency-Key claim, and `useQuery` caches by key and input. The golden fixture
gains a `POST` query so the whole generated tree is pinned.

## Technical Context

- **Language**: TypeScript (ESM), zod 4
- **Members**: `packages/application/actions`, `packages/developer/gen`, `packages/foundation/contracts`,
  `packages/application/clients` (tests)
- **Testing**: vitest in `src/**/__tests__/`; gen golden fixtures under `__golden__/`
- **Storage**: none
- **Runtime target**: every member that declares queries; every client that reads them
- **Depends on**: none

## Constitution Check

| Law                                   | Result | Note                                                                    |
| ------------------------------------- | ------ | ----------------------------------------------------------------------- |
| Boundaries (tier direction, ADR 0003) | PASS   | no new import                                                           |
| Secrets (ADR 0009)                    | N/A    | none                                                                    |
| Security                              | PASS   | read-only pipeline path unchanged; unsafe-method guards apply to `POST` |
| HTTP and events                       | PASS   | a body read on `POST`, per the ADR 0294 amendment of 2026-11-30         |
| Tenancy                               | PASS   | unchanged: tenant and scope from the session                            |
| Delegation                            | PASS   | Claude only                                                             |
| Not built yet (ADR 0011)              | N/A    | none                                                                    |
| Test placement (ADR 0022)             | PASS   | tests in `__tests__/`, goldens under `__golden__/`                      |
| Versions and catalogs                 | PASS   | one changeset (actions minor, gen minor, contracts patch)               |
| Deploy modes (ADR 0076)               | PASS   | same in all three                                                       |
| Licence tier (ADR 0077)               | PASS   | free, MIT                                                               |
| Docs and ADRs                         | PASS   | amends ADR 0294 decision 21                                             |

## Deploy modes

| Mode       | Behaviour                                  |
| ---------- | ------------------------------------------ |
| SaaS       | a declared `POST` query is served and read |
| On-prem    | the same                                   |
| Air-gapped | the same                                   |

## Correctness properties

- **P-001**: for a query, `checkEndpoints` and `readCallOptions` accept exactly `GET` and `POST`; for an action, every method but `GET` — Validates: AC-001, AC-002
- **P-002**: the generated tree for a member with a `POST` query equals the committed golden (client `remoteQuery`, registration, wiring, OpenAPI, manifest, Encore route) — Validates: AC-003
- **P-003**: a `POST` query fetched twice with one input sends one request with a JSON body and no query string; another input or an invalidation sends another — Validates: AC-004

## Architecture overview

The kind decides what a call is; the method only decides how its input travels. `readCallOptions` and
`checkEndpoints` express that in their method rule. Every downstream emitter and runtime already branched on the kind
(client factory, pipeline isolation, tool hints) or on the method only for transport (`httpCall`, the Encore raw
handler, OpenAPI's request body), so they compose without change.

## Components and responsibilities

- `readCallOptions` (actions): the method rule of `Query({...})` and `Action({...})`.
- `checkEndpoints` (gen): `endpoint_method_mismatch` from source.
- `Query`, `QueryOptions`, `HttpMethod`: docblocks.
- Golden `app-clients`: `PreviewChannelsQuery` on `POST /app/channels/preview` with `PreviewChannelsInput`.

## Files and folders

```text
packages/application/actions/src/core/functions/read-call-options.function.ts
packages/application/actions/src/core/functions/__tests__/read-call-options.function.test.ts
packages/application/actions/src/core/bases/query.base.ts
packages/application/actions/src/core/bases/__tests__/query.base.test.ts
packages/application/actions/src/core/types/query-options.type.ts
packages/developer/gen/src/core/functions/check-endpoints.function.ts
packages/developer/gen/src/core/functions/__tests__/check-endpoints.function.test.ts
packages/developer/gen/__golden__/app-clients/input/services/channels/src/node/queries/preview-channels.query.ts.golden
packages/developer/gen/__golden__/app-clients/input/services/channels/src/node/schemas/preview-channels-input.schema.ts.golden
packages/developer/gen/__golden__/app-clients/expected/** (seven regenerated files)
packages/developer/gen/README.md
packages/foundation/contracts/src/core/enums/http-method.enum.ts
packages/application/clients/src/core/functions/__tests__/http-call.function.test.ts
packages/application/clients/src/react/query-client/__tests__/use-query-client.test.tsx
apps/docs/src/docs/adr/0294-programming-model-v3-grammar-folders-identities-and-naming.mdx
apps/docs/src/docs/actions.mdx
apps/docs/src/docs/actions.ar.mdx
.changeset/query-post-body-read.md
```

## Data models and migrations

none

## Contracts

- `Query({ endpoint: { method: HttpMethod.Post, path } })` is accepted; the error text for a refused query method is
  "A query is read with GET, or POST for a body read, not <METHOD> (<key>)".
- Gen's `endpoint_method_mismatch` for a query names "a query reads with GET, or POST when its input travels as a body"
  and fixes with "write `method: HttpMethod.Get` (or `HttpMethod.Post` for a body read), or make it an Action".

## Error handling

Unchanged shapes: a `TypeError` from `Query({...})`, a gen refusal with its fix.

## Security and tenancy

No new path: the pipeline runs a query with `readOnly` isolation and claims no Idempotency-Key whatever its method;
the origin and CSRF guards treat a `POST` read as an unsafe method, so a cookie session must send the CSRF header, as
it does for actions.

## Testing strategy

Each behaviour has a test that fails without the change (revert-checked on box 2):

- AC-001: `check-endpoints.function.test.ts` ("takes a query read with POST"); the golden test
  (`src/node/__tests__/golden.test.ts`, app-clients) fails with the old check, since the fixture's query is refused.
- AC-002: `read-call-options.function.test.ts` and `query.base.test.ts`.
- AC-003: the app-clients golden.
- AC-004: `use-query-client.test.tsx` ("caches a query read with POST") and `http-call.function.test.ts` (pins the
  existing transport behaviour the change relies on).

The touched packages' tests, typecheck, oxlint and oxfmt pass on box 2 (Linux).

## Rollout

Next release train; consumers opt in by declaring a query on `POST` and running `stackra gen`. Rollback is reverting
the release; nothing persists.

## Delegation and risk plan

Claude only; one wave; route `spec-task`. R1.

## ADRs

ADR 0294 decision 21 and its amendment of 2026-11-30; ADR 0260 decisions 3, 4 and 6; ADR 0136 decision 2.

## Docs

ADR 0294; `apps/docs/src/docs/actions.mdx`, `actions.ar.mdx`; `packages/developer/gen/README.md`; the changeset.

## Complexity tracking

none
