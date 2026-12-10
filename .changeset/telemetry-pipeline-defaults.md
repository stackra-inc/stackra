---
"@stackra/logger": minor
"@stackra/container": minor
"@stackra/database": minor
"@stackra/queue": patch
"@stackra/repo-checks": minor
---

The telemetry pipeline never drops silently, its defaults follow the environment, and health sees capacity (ADR 0184,
amendment of 9 Dec 2026; STA-3956).

- `@stackra/logger`: every OTLP request is bounded by the new `OtlpConfig.exportTimeoutMs` (10 seconds) and a
  retryable failure (network error, timeout, 408, 429, 5xx) is sent once more after a jittered pause; another 4xx is
  not retried. Every drop (queue overflow, failed, refused or timed-out send, encode failure, and a series the metrics
  cap refuses) is counted in one per-process ledger (`telemetryDrops()`) that the OTLP metrics driver exports as
  `telemetry.dropped{signal, reason}` (`TELEMETRY_DROPPED_METRIC`). The share of new traces sampled now follows the
  running environment (`STACKRA_ENVIRONMENT`) through `OtlpConfig.traceSampleRatios` (`TRACE_SAMPLE_RATIOS`: all
  before production, 0.1 in production); `traceSampleRatio` is now optional and, when set, still applies everywhere.
  `traceSampleRatio(config)` gives the share in effect. A production service that set no `traceSampleRatio` now sends
  one in ten new traces: set `traceSampleRatio: 1` (or `traceSampleRatios.production`) in runway to keep all.
- `@stackra/container`: `Container.close({ hookTimeoutMs })` runs each `onApplicationShutdown()` in its own try,
  bounded by 10 seconds by default, and throws one `AggregateError` naming the classes that failed once every hook
  has run, so a throwing or hung hook no longer skips the telemetry flush.
- `@stackra/database`: the health indicator also reports `degraded` past `health.maxConnectionShare` (0.9) of the
  server's `max_connections` in use, or past `health.maxReplicaLag` (30 seconds) on a read replica; both are optional
  in a host override.
- `@stackra/queue`: `HeartbeatService.during` beats as the work starts and as it settles, so a Worker whose interval
  never fires still beats.
- `@stackra/repo-checks`: the `log-retention` rule (`checkLogRetention`, run by `pnpm validate`) holds every runway
  file's `observability.logs` to 30 days searchable and 13 months archived, or a reviewed `LOG_RETENTION_ALLOWED`
  entry.
