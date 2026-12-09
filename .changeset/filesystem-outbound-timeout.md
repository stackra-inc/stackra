---
"@stackra/filesystem": minor
---

Both S3 clients of the S3 disk are built with `awsClientOptions` of `@stackra/transport` (ADR 0260, amendment 2026-12-09, decision O6): the configured request timeout, a 3 s connection timeout and two attempts, so a hung request ends instead of waiting forever. `config.filesystem.s3` gains `timeout`, a `Duration` above zero and at most five minutes, default `PT60S` (above the ordinary 10 s because a server-side copy of a large range is quiet for a while before S3 answers). `@stackra/media`'s `guard_duty` scanner reads the same field. Upgrade note: a host that overrides `s3` as a whole object in its `FilesystemConfig` adds `timeout` (or spreads the base value, as the README shows) (STA-3923).
