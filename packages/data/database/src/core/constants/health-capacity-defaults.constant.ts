/**
 * Stackra file contract:
 * Purpose: `HEALTH_CAPACITY_DEFAULTS`, the capacity limits `DatabaseHealthIndicatorDriver` uses when
 *          `DatabaseConfig.health` sets none (STA-3956): `degraded` past 90% of the server's `max_connections` in
 *          use, or past 30 seconds of replay lag on a read replica.
 * Boundary: data only; runway's `config.database.health.maxConnectionShare` and `maxReplicaLag` override them per
 *           environment. Kept out of the schema's defaults so a host override of `health` that names only the
 *           original three fields still type-checks.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (amendment of 9 Dec 2026, STA-3956: health that sees capacity).
 */
import { Duration } from "@stackra/contracts";

/** The capacity limits of the database probe when config sets none. */
export const HEALTH_CAPACITY_DEFAULTS = Object.freeze({
  maxConnectionShare: 0.9,
  maxReplicaLag: Duration.seconds(30),
});
