---
"@stackra/entitlements": minor
"@stackra/clients": minor
---

Quota-gated actions can run: `MeterTotals` has its first two drivers (STA-3542, ADR 0216 amendment of 2026-12-07).
Before, a call gated by a `Quota` entitlement threw because no package or service implemented `MeterTotals`.

- `postgres` (`PostgresMeterTotalsDriver`, new `@stackra/entitlements/node` entry): a product's own rollup of
  `usage.recorded` events, one row per tenant, scope, meter and UTC day. `RollUpMeterTotalOnUsageRecordedListener`
  fills it once per event id, only while this driver is the bound `MeterTotals`. It answers count, sum, max, last and
  unique meters over whole UTC days, and refuses any other window. Its migration,
  `entitlements.0001_create_meter_totals`, creates three tenant-owned tables in the platform form (ADR 0239); a
  `unique` meter stores only the SHA-256 of each value.
- `service` (`ServiceMeterTotalsDriver`): the usage service's totals through the new `MeterServiceChannel` port,
  cached for the `maxAgeSeconds` the usage service sends. It fails closed: a failed call or an answer for another
  scope, meter or window throws, so the call is refused rather than run unmetered. `@stackra/clients` ships
  `TransportMeterServiceChannelDriver`, which calls `usage.meters.meter.total@1` (`GET /app/meters/total`).

A host picks the driver by configuration and moves from `postgres` to `service` without code changes.
