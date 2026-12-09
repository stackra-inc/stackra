---
"@stackra/config": minor
---

`SignerConfig.timeoutMs` (default 10000, 100 to 60000), how long one AWS KMS request may take, and the KMS client of `AwsSdkKmsClientDriver` is now bounded by it (ADR 0260 amendment 2026-12-09, STA-3923): a request timeout that throws, a 3 second connection timeout and two attempts, where the SDK's defaults had no limit and every tenant-key seal and unseal waited behind it. The Secrets Manager driver shares the same helper (`awsClientBounds`, behaviour unchanged). This package cannot call `awsClientOptions` or `outboundFetch` from `@stackra/transport` (it depends on `@stackra/errors`, which depends on this package), so the Google Secret Manager driver keeps its own `timeoutMs` and the three drivers stay on the lint exemption list.

Upgrade note: nothing to change; the default is 10 seconds.
