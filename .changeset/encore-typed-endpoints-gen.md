---
"@stackra/gen": minor
---

A service in typed Encore mode (`defineService({ encore: { endpoints: { mode: EncoreEndpointMode.Typed } } })`) gets
`api<Input, Output>()` endpoints typed by wire types written from the manifest's schemas, `auth: true` unless the action
lists the anonymous actor, answered by a generated `answerTyped` that maps the app's verified auth data to the actor, so
the app's own Encore auth handler, its typed dashboard and `encore gen client` all work. Each typed answer declares
`cacheControl: Header<"Cache-Control">`, so every authenticated answer is `private, no-store` (ADR 0325 rule 22). Raw
mode, the default, writes exactly what it wrote before. New refusals: `service_endpoints_invalid`,
`endpoint_actor_unresolved`, `typed_endpoint_stream`, `typed_endpoint_shape`, `typed_endpoint_query_shape` and
`typed_endpoint_reserved_field`. The generated `answerTyped` hands the auth data and the declared `keyFields` to
`serveTypedCall`, so an API key is refused; the `~encore/*` tsconfig path is read as JSONC (STA-2934).
