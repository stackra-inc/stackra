---
"@stackra/infra-cloudflare": minor
"@stackra/runway": minor
---

The root runway's `edge.rateLimit` takes `exemptHosts`, a list of lower-case host names the coarse per-IP rate limit
leaves out. `zoneEdge` writes the zone's one `http_ratelimit` rule with `not (http.host in {...})` instead of `true`
when the list is set, and the new `rateLimitExpression(edge)` export returns that expression. A Free zone holds one
rate-limiting rule and turns the runway's 600 per minute into 100 per 10 seconds per address, which a CI install from
one runner exceeds on a package registry (the 429s of STA-1919), so a machine host with its own guard is exempted rather
than given a rule of its own. `@stackra/runway` accepts the key in its closed `edge` block and its JSON Schema; a value
that is not a host name fails the parse naming its path. Nothing changes until a runway sets the key.
