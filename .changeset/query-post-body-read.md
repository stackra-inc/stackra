---
"@stackra/actions": minor
"@stackra/gen": minor
"@stackra/contracts": patch
---

A query may now read with `POST` when its input travels as a body (a preview, a quote, a report run): `Query({ endpoint: { method: HttpMethod.Post, path } })` is accepted, and gen's `checkEndpoints` no longer refuses it as `endpoint_method_mismatch` (STA-2942, ADR 0294 amendment of 2026-11-30). It stays a query: it runs read-only with no Idempotency-Key claim, its MCP tool keeps the read-only hints, and gen writes its client as a `remoteQuery`, so `useQuery` caches it by its key and input and refetches it when invalidated, where it used to have to be an action read through a mutation. A query on `PUT`, `PATCH` or `DELETE`, and an action on `GET`, are still refused. `HttpMethod`'s docs say so.
