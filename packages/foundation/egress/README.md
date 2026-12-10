# @stackra/egress

<!--
Stackra file contract:
Purpose: the package's reader guide: the egress guard, its policy, the runtimes per platform and their limits, and how
         it composes with the shared outbound-call function.
Boundary: documentation only; the code and the ADRs win on any difference.
Runtime: none
Governing contract: ADR 0546; ADR 0543 (decision 4: the floor); ADR 0260 (amendment 2026-12-09).
-->

The SSRF-safe egress guard. Before a Stackra server sends a request to a URL that a tenant, a user or a model chose (a
webhook receiver, a page to read, a remote tool, an integration base URL, a Web Push endpoint), the guard checks the
URL's text, resolves the host, checks **every** address against the platform floor, connects to the address it
checked, and checks every redirect hop again. A refusal is `EgressRefusedError` (`egress_refused`), thrown before
anything is sent.

**Tier:** `tier:lib` (`packages/foundation/egress`). Entries `.` and `./testing`. Depends on `@stackra/contracts` and
`@stackra/errors`. Decision record: ADR 0546 (`apps/docs/src/docs/adr/0546-one-ssrf-safe-egress-guard-for-chosen-outbound-urls.mdx`).

## What is here

| Entry       | Symbol                                     | Use                                                                   |
| ----------- | ------------------------------------------ | --------------------------------------------------------------------- |
| `.`         | `egressFetch`                              | `fetch` behind the guard: checks, pins, follows redirects by hand     |
| `.`         | `egressTransport`                          | the guard as a terminal `Transport` (`outboundFetch`'s `fetch`)       |
| `.`         | `assertEgress`                             | the whole check of one URL (text, then every resolved address)        |
| `.`         | `checkEgressUrl`                           | the text check alone, synchronous (a form can answer at once)         |
| `.`         | `isFloorHost`, `matchesHost`               | the floor and the host matcher (moved from `@stackra/sandbox`)        |
| `.`         | `egressRuntime`, `setEgressRuntime`        | the platform's runtime, detected once, or the one a host or test set  |
| `.`         | `nodeEgressRuntime`, `fetchEgressRuntime`  | the runtimes: pinned sockets on Node, the platform fetch elsewhere    |
| `.`         | `dohResolver`                              | DNS over HTTPS, the Workers resolver                                  |
| `.`         | `EgressRefusedError`, `EgressRefusalReason`| the refusal and its reasons                                           |
| `.`         | `EgressPolicy`, `EgressRuntime`, ...       | types                                                                 |
| `./testing` | `fakeEgressRuntime`                        | a table resolver and a connect over the global fetch a test stubbed   |

## Using it

```ts
import { egressFetch } from "@stackra/egress";

// https only, no redirect followed, the platform floor refused: the strict default.
const response = await egressFetch(endpoint.url, { method: "POST", body, signal });

// A reader that may follow redirects, each hop checked again, only to the hosts a merchant allowed.
const page = await egressFetch(url, { egress: { maxRedirects: 3, allowHosts: settings.allowHosts } });
```

With the shared outbound-call function (`outboundFetch` of `@stackra/transport`, STA-3923) the guard is the terminal
fetch, so the timeout, the caller's signal and the safe retries stay there and every attempt is checked again here:

```ts
await outboundFetch(url, { name: "webhooks.send", timeout, fetch: egressTransport({}) });
```

## The policy

| Field             | Default       | Meaning                                                                          |
| ----------------- | ------------- | -------------------------------------------------------------------------------- |
| `schemes`         | `["https:"]`  | the schemes allowed                                                              |
| `defaultPortOnly` | `false`       | refuse a URL that names a port                                                   |
| `allowHosts`      | none          | when set, only these hosts (exact names or `*.` wildcards)                       |
| `denyHosts`       | none          | always refused                                                                   |
| `floorHosts`      | none          | the deployment's own floor entries (its control plane), added to the built-in one |
| `trustedHosts`    | none          | names the platform itself declared that may sit on the floor (`*.tools.internal`) |
| `maxRedirects`    | `0`           | redirects followed; `0` returns a 3xx as it came                                 |

A policy comes from code or platform configuration, never from tenant input.

## The floor

Never reachable, whatever a policy says (trusted hosts aside): loopback (`127.0.0.0/8`, `::1`), RFC 1918, carrier-grade
NAT (`100.64.0.0/10`), link-local and cloud metadata (`169.254.0.0/16`, `fd00:ec2::254`), `0.0.0.0/8`, multicast,
reserved and documentation ranges, IPv6 unique-local (`fc00::/7`) and link-local, IPv4 hidden in IPv6 (mapped,
compatible, NAT64), local names (`localhost`, `*.localhost`, `*.local`, `*.internal`, `*.arpa`) and single-label names.

## Runtimes and their limits

| Platform        | Resolver                       | Connect                                     | Limit                                                                                                  |
| --------------- | ------------------------------ | ------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Node            | system (`dns.lookup`, all)     | `node:http(s)` pinned to the checked address | none known: SNI, the certificate check and `Host` stay the URL's name                                   |
| Workers         | DNS over HTTPS (`1.1.1.1`)     | platform `fetch`                            | `fetch` resolves again: a name re-pointed between check and connect is caught by Cloudflare's egress, which routes no private, loopback or link-local range, not by the guard |
| Browser, Hermes | none                           | platform `fetch`                            | the text is checked only; these never run a tenant's URL against the server's network                   |

The runtime is detected once. A test sets its own with `setEgressRuntime(fakeEgressRuntime({...}))` and clears it with
`setEgressRuntime(undefined)`, so no test reaches DNS or a real host.

## Rules

- Every `fetch` in `packages/communication/**` and `packages/application/ai/**` goes through `egressFetch` or
  `egressTransport` (Semgrep `stackra.egress-raw-fetch`).
- A refusal names the host and the reason, never the path, the query or a credential.
