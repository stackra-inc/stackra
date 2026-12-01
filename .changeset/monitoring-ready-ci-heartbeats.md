---
"@stackra/infra-observability": minor
"@stackra/runway": patch
---

Monitoring for paths a plain status check cannot see, and heartbeats for CI itself (STA-2955).

- An `observability.uptime` entry can check a `keyword` the body must hold, or name a `package`: the monitor then runs a Playwright scenario that installs the package's `latest` from the registry at its URL (dist-tag, manifest, tarball) and fails naming the first step that does not answer. One check per entry; two are refused.
- `observability.heartbeats.workflows` lists scheduled CI workflows that beat a Better Stack heartbeat after they pass. `secret` names the CI secret (listed in `secrets.ci`) that holds the ping URL, never the URL. The stack declares one heartbeat per entry and exports its ping URL as the secret output `workflowHeartbeats.<secret>`; `workflowHeartbeats` is exported from `./node`.
- `@stackra/runway` accepts the new keys in the root runway.
