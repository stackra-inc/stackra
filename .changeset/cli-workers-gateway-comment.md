---
"@stackra/cli": patch
---

`stackra create --target workers` says where the API host goes: the generated services are private behind the
product's API gateway (STA-3827), so the comment above `targets.cloudflare-workers.members` points at
`gateway.environments.<env>.customDomains` instead of asking for a Custom Domain per service.
