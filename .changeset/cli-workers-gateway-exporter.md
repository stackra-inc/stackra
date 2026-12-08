---
"@stackra/cli": minor
---

`stackra runway deploy` hands Runway gen's gateway writer (STA-3827), so the product's API gateway module is written
from the checked-out services' routes before the gateway ships.
`stackra create --target workers` says where the API host goes: the generated services are private behind the gateway,
so the comment above `targets.cloudflare-workers.members` points at `gateway.environments.<env>.customDomains`.
