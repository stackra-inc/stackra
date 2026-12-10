---
"@stackra/runway": minor
"@stackra/cli": minor
---

`stackra runway up <env> --product <key>` takes a product from nothing to live in one run (STA-3856, owner ruling of
9 Dec 2026). It runs twelve stages in order, each idempotent: runner proof, vault, generated secrets, DNS, host
services, identity, data, Cloudflare resources, principals, secret sync, deploy and smoke. It stops at the first stage
that fails, waits for the owner or is missing from this version, and keeps a resume file under `.stackra/runway-up/`,
so the next run starts from that stage. `--names` (or `--plan`) lists what each stage would create, names only.
`--from` and `--only` pick the stages. The DNS stage prints the exact records and stops with exit 3 until the owner
passes `--dns-applied`. Production needs `--confirm <product>-production`. The data, principals, secret sync, deploy
and smoke stages are wired now. Vault, secrets, compose, identity, resources and the runner proof are typed
placeholders that answer "not available in this version" until their lanes land. New in `@stackra/runway/node`:
`RunwayUpCommand`, `runRunwayUp`, `runwayUpStages`, `RUNWAY_UP_STAGE_NAMES`, `unavailableStage`, `dnsUpStage`,
`workersDnsRecordsOf`, `runwayUpSummary`, the `RunwayUpStateStore` and `GatewayProbe` ports with their file, fetch
and memory drivers, and the `RunwayUpStage` contract's types. `stackra runway` fills the deploy stage
with `stackra deploy` through `RunwayUpCommand.hostOverrides`.
