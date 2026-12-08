---
"@stackra/infra-aws-runtime": patch
---

The AWS runtime plan skips a Postgres resource with `engine: figentra-data` (ADR 0544; STA-3616): Runway's `runway data`
command provisions it on Figentra's own cluster, so it plans no RDS or Aurora server, no proxy and no cost for it. A
workload alias that names a variable of such a database is refused, since AWS holds no parameter for it.
