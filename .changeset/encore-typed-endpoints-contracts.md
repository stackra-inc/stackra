---
"@stackra/contracts": minor
---

`defineService` takes an optional `encore.endpoints` section (`EncoreEndpointsDefinition`): `mode` is
`EncoreEndpointMode.Raw` (the default) or `EncoreEndpointMode.Typed`, and a typed service may name the function that maps
its Encore app's auth data to the call's actor (`actor: { from, name, keyFields? }`; `keyFields` names the auth-data
fields that mark an API key, which a typed call refuses). Without the section nothing changes (STA-2934).
