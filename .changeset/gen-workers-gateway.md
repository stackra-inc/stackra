---
"@stackra/gen": minor
---

gen writes the product's API gateway Worker (STA-3827): `emitGatewayWorker(plan)` returns one plain JavaScript module
(`GATEWAY_FILES.entry`, `.stackra/gateway/worker.js`) with the route table of every routed service and the gateway's
code, modelled on Encore's API gateway for the Node target. It routes by mount (the longest prefix, stripped, as Workers
for Platforms bundle mode does), then by method and path, most specific first; an unknown path is a 404 `not_found` and
a wrong method a 405 `method_not_allowed` with `Allow`, in the Stackra error envelope; `/healthz` and `/readyz`
aggregate every service, `/-/version` names its version, `/openapi.json` indexes each service's document, and a
mounted service's own probes answer under its mount for the deploy smoke. The caller's `Authorization`, cookies and
`Stackra-On-Behalf-Of` pass untouched; the gateway adds no credential and drops a caller's `x-stackra-gateway-*` and
`x-stackra-internal-*` headers; it keeps or mints the request id and continues the W3C trace with a new span. A Workers
service's facts now carry its HTTP `routes` (method, path, endpoint, anonymous), which the table is built from.
