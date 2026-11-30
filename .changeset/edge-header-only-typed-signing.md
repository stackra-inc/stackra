---
"@stackra/app": minor
---

Typed Encore endpoints accept an edge-signed write (STA-2946). `@stackra/app` adds `signEdgeHeaders`, the header-only
edge signature for typed routes (the identity headers with the tenant hint, the public host, the request id as the
nonce, the timestamp, the method and the path; no body hash), and `@stackra/app/contracts` adds
`EdgeHeaderSignatureInput` and the `EdgeHeader.Host` and `EdgeHeader.HeaderSignature` names. `EdgeHeaderGuard` checks a
typed call (`serveTypedCall`) by that signature when the Worker sent one, with the same key rotation, age window and
replay refusal; every other request, raw mode included, is still checked by the body signature only. The edge Worker
sends it only with `EDGE_SIGN_TYPED_HEADERS=true` (off by default).
