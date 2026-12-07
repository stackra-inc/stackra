---
"@stackra/gen": patch
---

`worker_driver_not_loadable` names the ports that are not available on Cloudflare Workers in this release
(STA-3671): a service whose `KeyProvider` or `KmsClient` a Worker would lose is told so, why (both need the runtime's
cloud role, and `ephemeral` keys would differ between isolates), what to do instead, and the issue that tracks a
Workers driver. Every other port keeps the generic advice.
