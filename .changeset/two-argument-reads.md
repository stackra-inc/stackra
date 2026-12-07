---
"@stackra/clients": minor
"@stackra/app": patch
"@stackra/gen": patch
---

A read addressed by more than one argument (an athlete and a term, an athlete and a filters object) is now one
generated query a screen reads with `useQuery` (STA-2943, ADR 0260 amendment of 2026-11-30). The route path a
`remoteQuery` or `queryRef` names stays in its type (`QueryRef<I, O, Path>`), so `useQuery(AthleteAttendanceQuery,
{ athleteId: picked ?? null, filters })` accepts a route `:param` that is not there yet and waits, sending nothing,
until it is; every argument is in the cache key `[key, input]` and in the call. New types `UseQueryInput` and
`PathParams`. The server now reads a GET query field that is an object from the JSON text the client sends for it, and
gen's `openapi.json` declares such a field with `content: application/json` instead of an exploded `schema`.
