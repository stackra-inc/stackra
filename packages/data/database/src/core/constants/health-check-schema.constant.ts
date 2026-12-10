/**
 * Stackra file contract:
 * Purpose: `HEALTH_CHECK_SCHEMA`, the zod schema of the `health` field of `DatabaseConfig`: how long `DatabaseHealthIndicatorDriver` waits for its
 *          probe, whether a failed probe fails `/readyz` (`critical`) or only degrades it, whether a runtime role
 *          that can bypass row-level security fails it (`rowSecurity`, tenancy audit gap J), and the capacity limits
 *          past which it reports `degraded`: the share of `max_connections` in use and a replica's replay lag
 *          (STA-3956).
 * Boundary: an internal part of this package's shipped config schema, not exported. A timeout reads either duration form (stackra-223) and is stored canonical. Every field has a default, so
 *           `.parse({})` gives the defaults the options class initializes (tested). Runway sets it per environment.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26); registry gap R-27; gap analysis devx-ops "Health checks" (P0, owner D10).
 */
import { Duration } from "@stackra/contracts";
import { z } from "zod";

import { CANONICAL_DURATION_SCHEMA } from "#core/constants/canonical-duration-schema.constant";

/**
 * The shipped `health` field: a two second probe whose failure fails readiness, degraded past 90% of the server's
 * connections or 30 seconds of replica lag. `rowSecurity` also fails readiness
 * when the runtime role can bypass row-level security; Runway turns it on for deployed environments (off by default,
 * because local and test databases connect as a superuser).
 */
export const HEALTH_CHECK_SCHEMA = z
  .object({
    timeout: CANONICAL_DURATION_SCHEMA.default(Duration.seconds(2)),
    critical: z.boolean().default(true),
    rowSecurity: z.boolean().default(false),
    // STA-3956: past this share of the server's max_connections in use, the probe reports degraded (0 to 1); unset,
    // HEALTH_CAPACITY_DEFAULTS.maxConnectionShare (0.9).
    maxConnectionShare: z.number().gt(0).max(1).exactOptional(),
    // STA-3956: past this replay lag on a read replica, the probe reports degraded; a primary has none. Unset,
    // HEALTH_CAPACITY_DEFAULTS.maxReplicaLag (30 seconds).
    maxReplicaLag: CANONICAL_DURATION_SCHEMA.exactOptional(),
  })
  .default(() => ({ timeout: Duration.seconds(2), critical: true, rowSecurity: false }));
