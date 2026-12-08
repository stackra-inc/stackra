---
"@stackra/runway": minor
---

The Workers provider ships the product's API gateway (STA-3827). With a `gateway` host in the environment (or any
private service), `targets.cloudflare-workers` gains a `gateway` member: its module is written by the injected
`exportGateway` (gen) from every routed service's facts (`gatewayPlanOf`), its deploy config is rendered by Runway
(`renderGatewayConfig`: the name from `gateway.name`, one service binding per routed service to that environment's
Worker, `CF_VERSION_METADATA`, the API host as a Custom Domain), and it ships first, then the services. A new routed
service ships before the gateway (its binding needs the Worker) and is smoked through it once it serves. A private
service is smoked through the gateway under its mount (`https://api.<host>/<key>/healthz` and `/readyz`), the gateway
at its aggregated `/healthz`. A rollback to a record from before the gateway leaves the gateway as it is. Workers facts
gain `routes` (read as none when absent). New: `gatewayPlanOf`, `gatewayBindingOf`, `gatewayWorkerNameOf`,
`renderGatewayConfig`, `GatewayPlan` and `GatewayExporter`.
