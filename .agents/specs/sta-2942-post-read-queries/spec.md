# Feature Specification: gen: a declared read on POST is a query with a cached, keyed, refetchable client

**Feature Branch**: `figentra/sta-2942-post-read-queries`

**Created**: 2026-11-30

**Status**: Implementing

**Tier**: feature

**Approver**: CTO

**Linear**: STA-2942

**Clarifications status**: complete

**Input**: Some reads take an input too large or too structured for a query string: a booking or series preview, an
audience preview, an order quote, a report run. ADR 0294 decision 21 put every query on `GET`, and both `Query({...})`
(`readCallOptions`) and gen's `checkEndpoints` refused a query overridden to any other method
(`endpoint_method_mismatch`). Such a read was declared as an action to get its `POST` route, so gen wrote its client as
a `remoteAction` and a screen read it through a mutation: no cache key, no cached answer, no refetch. Academorix still
writes these hooks by hand (the CTO's ruling on ACA-183, 2026-11-30, held group 2: about 17 hooks, for example
`useFacilityBookingPreview`, `useMarketingAudiencePreview`, `useOrderQuote`, `useReport`).

### Sources

- STA-2942 (Linear); ACA-183 (the CTO's ruling of 2026-11-30, held group 2, "POST reads")
- ADR 0294 decision 21 (the endpoint convention) and its amendment of 2026-11-30 (this change); ADR 0260 decisions 3,
  4 and 6 (`remoteQuery`); ADR 0136 decision 2 (queries have no transaction)
- `packages/application/actions/src/core/functions/read-call-options.function.ts`;
  `packages/developer/gen/src/core/functions/check-endpoints.function.ts`;
  `packages/developer/gen/src/core/functions/emit-clients.function.ts` (already writes `remoteQuery` by kind);
  `packages/application/clients/src/core/functions/http-call.function.ts` (already sends a non-`GET` input as a body)

## Impact

- **Apps touched**: none (`apps/docs` pages `actions.mdx`, `actions.ar.mdx` and ADR 0294 only)
- **Services touched**: none; a member that declares a query on `POST` now passes `stackra gen` and gets a
  `remoteQuery` client, an Encore route on `POST`, an OpenAPI `post` operation with a request body and a read-only
  MCP tool
- **Packages touched**: `@stackra/actions` (packages/application/actions), `@stackra/gen` (packages/developer/gen),
  `@stackra/contracts` (packages/foundation/contracts, docs of `HttpMethod` only); tests only in `@stackra/clients`
- **Public contract change**: `Query({ endpoint })` accepts `HttpMethod.Post` (it threw a `TypeError` before); gen's
  `endpoint_method_mismatch` no longer covers a query on `POST`; `QueryOptions.endpoint` and `HttpMethod` docs say so.
  No exported type or signature changes.
- **Cross-service events**: none
- **Tenancy and data**: none; a `POST` query runs through the same pipeline under the caller's tenant and scope, with
  `readOnly` isolation
- **Security and privacy**: no new surface beyond a route the member declares; a `POST` read meets the unsafe-method
  guards (origin, CSRF) like any `POST`, and the pipeline never claims an Idempotency-Key for a query
- **Secrets**: none
- **ADR needed**: no new ADR; ADR 0294 decision 21 amended 2026-11-30
- **New dependencies**: none
- **Deploy modes**: the same in all three
- **Licence tier**: free (MIT, this repo)
- **UI surfaces**: none
- **Docs to update**: ADR 0294 (amendment of 2026-11-30, decision 21, the dictionary's Query row);
  `apps/docs/src/docs/actions.mdx` and `actions.ar.mdx` (the endpoint section); `packages/developer/gen/README.md`
  (`endpoint_method_mismatch`); the docblocks of `Query`, `QueryOptions`, `readCallOptions`, `checkEndpoints` and
  `HttpMethod`; one changeset
- **Lane**: full
- **Change risk**: R1 (a refusal narrows; no existing route, client or output changes)

## Compatibility and migration

- Additive: every route that passed before passes and generates the same files. A query on `PUT`, `PATCH` or `DELETE`
  and an action on `GET` are still refused.
- A consumer that declared a body read as an action may turn it into a `Query` with the same `POST` route; its client
  becomes a `remoteQuery` (read with `useQuery` instead of a mutation) and its MCP tool gains the read-only hints. The
  key keeps its `@1` version; the move is the consumer's choice.
- Semver: minor for `@stackra/actions` and `@stackra/gen`, patch for `@stackra/contracts` (docs).

## Risks

- The generated public SDKs (`emit-sdks`) mint an Idempotency-Key for every non-`GET` call, a `POST` query included;
  the pipeline ignores it for a query, so the only cost is a header. Follow-up if it matters.
- A `POST` read is not cached by HTTP intermediaries; the client cache (`useQuery`) is the cache.

## Acceptance criteria

- **AC-001**: WHEN a query declares `endpoint: { method: HttpMethod.Post, path }`, THE gen `checkEndpoints` SHALL accept it, and SHALL still refuse a query on `PUT`, `PATCH` or `DELETE` with `endpoint_method_mismatch`.
- **AC-002**: WHEN `Query({...})` is called with a `POST` endpoint, THE `readCallOptions` function SHALL accept it, and SHALL still throw a `TypeError` for a query on another method other than `GET` and for an action on `GET`.
- **AC-003**: WHEN a member declares a query on `POST`, THE gen SHALL write its client as a `remoteQuery` with that endpoint, a `ServiceClient` member, a registration with the read permission and `L0` risk, a binding of kind `query`, an OpenAPI `post` operation with a JSON request body, and a manifest entry with read-only tool hints.
- **AC-004**: WHEN a generated `remoteQuery` on `POST` is fetched through `useQueryClient` over the HTTP transport, THE client SHALL send the input as a JSON body with no query string, cache the answer under the query key and input, answer a repeat from the cache, keep another input as another entry, and refetch after the entry is invalidated.

## Open questions

None.

## Status history

- 2026-11-30 → Clarified (the CTO's ruling on ACA-183, held group 2)
- 2026-11-30 → Planned (plan.md)
- 2026-11-30 → Tasked (tasks.md)
- 2026-11-30 → Implementing (built and tested on box 2; awaiting the CTO's approval)
