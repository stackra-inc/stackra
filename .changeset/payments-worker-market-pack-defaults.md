---
"@stackra/payments": patch
---

`MarketPackPaymentDefaultsDriver`, the `market-pack` driver of `MarketPaymentDefaults`, now declares `runtimes: ["node", "worker"]`, in its class and in the manifest. It imports no Node module: it reads market-pack data through the web-standard entry of `@stackra/market-packs` and the injected `PaymentPackSource` and `Clock`. A service sent to `cloudflare-workers` keeps it in its Workers wiring, so OS no longer stops at gen with `worker_driver_not_loadable payments.MarketPaymentDefaults` (STA-3885).
