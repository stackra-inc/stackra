# Feature Specification: clients and gen: a read addressed by two arguments is one generated query that waits for them

**Feature Branch**: `figentra/sta-2943-two-argument-reads`

**Created**: 2026-11-30

**Status**: Implementing

**Tier**: feature

**Approver**: CTO

**Linear**: STA-2943

**Clarifications status**: complete

**Input**: Some reads are addressed by more than one argument: an athlete and a term, an athlete and a filters object.
Academorix still writes their hooks by hand (`useAthleteAttendance(athleteId, filters)`, `useTermReview(athleteId,
query)`, audit record reads and others; the CTO's ruling on ACA-183, 2026-11-30, held group 4) because a generated read
took one input and nothing made it wait while the screen did not have every argument yet: the hand-written hooks key on
`athleteId ?? ""` and gate on `enabled: !!athleteId`. In Stackra such a read is one query whose input holds every
argument: the record in the route path (`GET /app/athletes/:athleteId/attendance`) and the rest as query fields. Three
things were missing: (1) `useQuery` typed the input as the plain `RefInput`, so the route param could not be `null`,
and an absent param reached `httpCall`, which throws; (2) a filters object went out as JSON text in the query string,
but the server left it a string, so the pipeline refused it; (3) `openapi.json` declared that object as an exploded
`schema` parameter, which is not how the client sends it.

### Sources

- STA-2943 (Linear); ACA-183 (the CTO's ruling of 2026-11-30, held group 4, "two client arguments")
- ADR 0260 decision 4 and its amendment of 2026-11-30 (this change); ADR 0079 (TanStack Query core); ADR 0294
  decision 10 (`openapi.json`); ADR 0237 (STA-2577 note: raw adapters)
- `packages/application/clients/src/react/query/use-query.ts`, `packages/application/clients/src/core/functions/http-call.function.ts`
  (fills `:params`, writes a non-scalar query value as JSON), `packages/runtime/app/src/server/functions/coerce-query-input.function.ts`,
  `packages/developer/gen/src/core/functions/open-api-of.function.ts`, `packages/developer/gen/src/core/functions/emit-clients.function.ts`
  (already writes the route path literal into each `remoteQuery`)

## Impact

- **Apps touched**: none (`apps/docs` pages `clients-and-tools.mdx`, `clients-and-tools.ar.mdx` and ADR 0260 only)
- **Services touched**: none; a service whose GET query has an object field now accepts it from the query string, and
  its `openapi.json` declares that field with `content: application/json`
- **Packages touched**: `@stackra/clients` (packages/application/clients), `@stackra/app` (packages/runtime/app),
  `@stackra/gen` (packages/developer/gen)
- **Public contract change**: additive. `QueryRef`, `QueryRefOptions` and `RemoteCallOptions` gain a third type
  parameter `Path extends string = string` (the route path, kept as a literal); `remoteQuery` and `queryRef` infer it.
  New exported types `QueryInput<Q>` and `PathParams<Path>`. `useQuery` (react and native) takes `QueryInput<Q>`: a
  route `:param` may also be `null` or `undefined`, and the hook stays disabled until each is present. A ref without a
  literal path keeps its plain input. `coerceQueryInput` parses an object or record field's JSON text. `openApiOf`
  writes an object query parameter with `content` instead of `schema`.
- **Cross-service events**: none
- **Tenancy and data**: none; the route param still wins over a query field of the same name on the server, so a
  caller cannot address another record than the one in its path
- **Security and privacy**: none; parsed JSON is validated by the input schema in the pipeline as before, and text that
  is not a JSON object stays a string for the schema to refuse
- **Secrets**: none
- **ADR needed**: no new ADR; ADR 0260 amended 2026-11-30
- **New dependencies**: none
- **Deploy modes**: the same in all three
- **Licence tier**: free (MIT, this repo)
- **UI surfaces**: none
- **Docs to update**: ADR 0260 (amendment of 2026-11-30); `apps/docs/src/docs/clients-and-tools.mdx` and
  `clients-and-tools.ar.mdx`; `packages/application/clients/README.md`; `packages/developer/gen/README.md`; the
  docblocks of `useQuery`, `QueryRef`, `QueryRefOptions`, `RemoteCallOptions`, `remoteQuery`, `queryRef`,
  `coerceQueryInput` and `openApiOf`; one changeset
- **Lane**: full
- **Change risk**: R1 (a query that ran before with every param present runs the same; a query that would have thrown on
  a missing param now waits; an object query field that was refused is now read)

## Compatibility and migration

- Additive for callers: every `useQuery` input that typechecked before still does. A screen that passed `enabled:
!!athleteId` keeps working; it may drop the gate and pass `athleteId: picked ?? null`.
- A hand-written two-argument hook moves to `useQuery(TheQuery, { athleteId, ...rest })` or `{ athleteId, filters }`.
  The key changes from the hand-written `[root, name, id, q]` to `[TheQuery.key, input]`, so its invalidations move to
  the query ref (`invalidates: [TheQuery]`) at the same time.
- Wire: a GET query's object field was already sent as JSON text by `httpCall`; only the server now reads it.
- Semver: minor for `@stackra/clients` (new exported types), patch for `@stackra/app` and `@stackra/gen`.

## Risks

- A route param of `0` or `false` counts as present (only `null`, `undefined` and `""` wait). Route params are ids, so
  this matches how `httpCall` fills them.
- An array query field is still sent as JSON text by `httpCall` and read as repeated values by the server; this change
  does not touch arrays (follow-up: STA-2943 open issue in the PR body).
- The sibling change STA-2942 adds another query to the same `app-clients` golden; whichever lands second regenerates
  the golden.

## Acceptance criteria

- **AC-001**: WHEN a generated or written `remoteQuery`/`queryRef` names a route path literal with `:params`, THE
  `useQuery` input type SHALL allow each such field to be `null` or `undefined`, SHALL still require the field to be
  named, and SHALL keep every other field's own type; a ref without a literal path SHALL take its plain input.
- **AC-002**: WHEN `useQuery` (react or native) runs with a route `:param` that is `null`, `undefined` or empty, THE
  hook SHALL send nothing and stay pending and idle; WHEN the param arrives, it SHALL fetch with every argument; the
  caller's `enabled: false` SHALL still win.
- **AC-003**: THE cache key of such a read SHALL be `[Query.key, input]` with every argument in the input, so two
  inputs that differ in either argument are two entries.
- **AC-004**: WHEN a GET call's object or record field arrives as JSON text, THE server SHALL pass it to the call as the
  object, and SHALL leave text that is not a JSON object as sent; the path param SHALL win over a query field of the
  same name.
- **AC-005**: WHEN a member declares a GET query with a path param and an object field, THE gen SHALL write its
  `remoteQuery` with the literal route, a `ServiceClient` member, the Encore route, the manifest entry and an OpenAPI
  `get` operation whose object query parameter uses `content: application/json`.

## Open questions

None.

## Status history

- 2026-11-30 → Clarified (the CTO's ruling on ACA-183, held group 4)
- 2026-11-30 → Planned (plan.md)
- 2026-11-30 → Tasked (tasks.md)
- 2026-11-30 → Implementing (built and tested on box 2; awaiting the CTO's approval)
