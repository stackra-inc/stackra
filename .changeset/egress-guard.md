---
"@stackra/egress": minor
"@stackra/sandbox": patch
---

Add `@stackra/egress`, one SSRF-safe egress guard for every server-side request to a URL a tenant, a user or a model
chose (ADR 0546, STA-3983). `egressFetch` checks the URL's text, resolves the host, refuses it when any address is on
the platform floor (loopback, RFC 1918, carrier-grade NAT, link-local and cloud metadata, IPv6 unique-local and
link-local, local names), connects on Node to the address it checked with SNI and `Host` kept, and follows redirects
by hand, checking each hop again. A refusal is `EgressRefusedError` (`egress_refused`). `egressTransport` is the same
guard as a terminal transport for the shared outbound-call function. On Workers the check uses DNS over HTTPS and
Cloudflare's egress is the second layer; the README states the limit.

`@stackra/sandbox`: `isFloorHost` and `matchesHost` moved to `@stackra/egress`; the sandbox still exports both, so no
import changes.
