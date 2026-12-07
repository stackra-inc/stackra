/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./node` entry of @stackra/entitlements (the `postgres` driver of `MeterTotals`, its
 *          migration and the `usage.recorded` listener that rolls usage into it, STA-3542) until `stackra gen` writes
 *          the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. Imports `contracts`, never `testing`. Node only: the driver
 *           needs a Postgres connection.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; ADR 0216 (as amended 2026-12-07).
 */
export { CreateMeterTotalsMigration } from "#node/database/migrations/0001-create-meter-totals.migration";
export { PostgresMeterTotalsDriver } from "#node/drivers/postgres-meter-totals.driver";
export { RollUpMeterTotalOnUsageRecordedListener } from "#node/listeners/roll-up-meter-total-on-usage-recorded.listener";
export type { MeterUsage } from "#node/types/meter-usage.type";
