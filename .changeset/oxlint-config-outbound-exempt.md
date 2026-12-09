---
"@stackra/oxlint-config": patch
---

The preset's temporary `LEGACY_OUTBOUND` list of 88 call sites is gone: every outbound call in the framework's packages now goes through `outboundFetch` or `awsClientOptions` (STA-3923). Ten files stay in a reasoned `OUTBOUND_EXEMPT` override: three that are not outbound calls, five below `@stackra/transport` in the dependency graph that bound their calls by hand, and two Pulumi dynamic providers to move later.

Upgrade note: nothing changes for apps; under `packages/`, `stackra/no-raw-fetch` and `stackra/aws-client-options` now apply to every file but those ten.
