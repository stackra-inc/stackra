---
"@stackra/notifications": minor
"@stackra/search": minor
"@stackra/access-log": minor
"@stackra/reports": minor
"@stackra/identity": minor
"@stackra/gen": patch
---

More drivers now run on Cloudflare Workers (STA-3922, ADR 0542 decision 5). Each lists `worker` in `runtimes`, and the `worker-driver-closure` repository check shows that its whole import closure is Workers-safe:

- `notifications.driver: notifications` (`NotificationsNotifierDriver`)
- `search.driver: postgres` (`PostgresSearchDriver`, which reaches Postgres through Hyperdrive)
- `access_log.sink: postgres` (`PostgresAccessLogSinkDriver`)
- `reports.engine: postgres`, `reports.forecaster: http` and `reports.productAnalytics: posthog`

gen's Workers wiring keeps these drivers instead of refusing the service.

`@stackra/identity` adds `identity.approvalChallenges: none` (`NoneAppApprovalChallengesDriver`), for a product with no app approval. It fails closed: it stores nothing, it refuses to create a challenge or bind a device, and every read answers as for an unknown challenge. It runs on every runtime, so a product no longer needs its own copy.

`WORKER_PORT_GAPS` now names the four ports that have no Workers driver in this release, so gen's refusal gives the reason and what to do: `ImageTransformer` (sharp), `ContentCredentials` (c2pa), `FileScanner` (clamd socket, AWS SDK) and `WebhookObjectSink` (AWS SDK).
