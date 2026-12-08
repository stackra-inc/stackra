---
"@stackra/runway": minor
---

Services on the Workers target are private behind the product's API gateway (STA-3827, owner ruling of 9 Dec 2026:
"API gateway handles all, no direct service call"). A `services` member of `targets.cloudflare-workers` keeps no public
hostname: `runway validate` and the Workers provider's plan and apply refuse its `customDomains` (its own, an
environment's or the target's `defaults`), `workersDev: true` and `previewUrls: true`, and a private member is rendered
with `workers_dev` and `preview_urls` off. The escape hatch is `public: true` with a `publicReason`. New: the
`targets.cloudflare-workers.gateway` block (`WORKER_GATEWAY_SETTINGS_SCHEMA`: `enabled`, on by default; `name`; `routes`,
every generated service at `/<key>` by default, the default mount of Workers for Platforms bundle mode too; and the
gateway's operational settings per environment), `checkWorkersGateway`, `gatewayRoutesOf`, `isPrivateWorkerMember`,
`WORKER_GATEWAY` and `GATEWAY_MOUNT_PATTERN`. Rollback, current and verify skip the check, so a runway written before
the gateway can still be rolled back.

**Migration.** A runway whose service members carry `customDomains` fails `runway validate` with the fix in the message:
move the API host to the gateway (`gateway.environments.<env>.customDomains: [api.<product>.<zone>]`), remove each
service's `customDomains`, and reach the service at `https://api.<product>.<zone>/<key>/…`. A service that must keep its
own host (a provider that cannot follow a move) says `public: true` with a `publicReason`. The old per-service Custom
Domains stay attached until the owner detaches them in Cloudflare and removes their DNS records (an owner step: Runway
never deletes a domain). The gateway Worker itself ships in the next STA-3827 release.
