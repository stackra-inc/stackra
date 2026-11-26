---
"@stackra/infra-cloudflare": minor
"@stackra/runway": minor
---

The root runway's `edge.rateLimit` takes `exemptHosts`, a list of lower-case host names the coarse per-IP rate limit
leaves out. When the list is set and the zone has a rate limit, `zoneEdge` adds a custom rule in the
`http_request_firewall_custom` phase that skips the `http_ratelimit` phase for `http.host in {...}`; the per-IP rule
keeps `true`, because a Free zone's rate-limiting rule may test only the path and the verified-bot flag, while custom
rules take the host and the skip action on every plan. The new `exemptHostsExpression(edge)` export returns that host
expression, or null. A Free zone holds one rate-limiting rule and turns the runway's 600 per minute into 100 per
10 seconds per address, which a CI install from one runner exceeds on a package registry (the 429s of STA-1919), so a
machine host with its own guard skips the limit. `@stackra/runway` accepts the key in its closed `edge` block and its
JSON Schema; a value that is not a host name fails the parse naming its path. Nothing changes until a runway sets the
key; a zone whose custom-rules entry point was made by hand imports it before the first `pulumi up` with the key.
