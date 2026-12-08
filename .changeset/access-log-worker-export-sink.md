---
"@stackra/access-log": patch
---

The `https` driver of `AuditExportSink` (`HttpsAuditExportSinkDriver`) now declares `runtimes: ["node", "worker"]`, in its class and in the manifest. It calls only the global `fetch`, so a service sent to `cloudflare-workers` keeps it in the Workers wiring, and `stackra create --target workers` no longer stops at gen with `worker_driver_not_loadable access_log.AuditExportSink` (STA-3678).
