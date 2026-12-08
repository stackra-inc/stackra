/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./node` entry of @stackra/locking (the Postgres advisory-lock and Valkey drivers) until
 *          `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. Server only: the drivers reach Postgres through
 *           @stackra/database and Valkey through iovalkey. Gen finds the token-table migration by its path, as every
 *           migration; it is also re-exported (`CreateLockTokensMigration`), so another package's integration test can
 *           make the real lock store (STA-3273).
 * Runtime: node
 * Governing contract: ADR 0294 (decision 15); ADR 0127 2026-10-24 note (an entry exists once its folder has a file);
 *                     the STA-347 stand-in barrel decision.
 */
export { CreateLockTokensMigration } from "#node/database/migrations/0001-create-lock-tokens.migration";
export { PostgresLockDriver } from "#node/drivers/postgres-lock.driver";
export { ValkeyLockDriver } from "#node/drivers/valkey-lock.driver";
