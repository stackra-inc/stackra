/**
 * Stackra file contract:
 * Purpose: `DATABASE_CONFIG_SCHEMA`, the zod schema this package ships for `DatabaseConfig` (exported as
 *          `DatabaseConfig$`): the `driver` that selects the `Database` driver, the `health` field that tunes
 *          `DatabaseHealthIndicatorDriver` for `/readyz`, and the
 *          `timeouts` every runtime session starts with, the `pool` of one instance (ADR 0473), the
 *          `readYourWrites` window a replica query stays on the primary after its caller's write (STA-1504), and the
 *          `region` key of the deployment the database serves (stackra-310), and the `queries` guard: the slow-statement
 *          threshold, the repeat limit and the strict switch (stackra-282), `replicaReads`: the default replica lag,
 *          the lag reading's reuse and where queries read by configuration (STA-1464), and the `hyperdrive` driver's
 *          binding, connections per invocation and pooled hosts (ADR 0542 decision 3), `tls`: the cluster CA a deployed
 *          connection verifies the server against, and `environment`, the running environment, which decides whether
 *          the connection must verify the server (STA-3977 F8).
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults and a host's generated `DatabaseConfig$` can `.extend` it. The defaults equal
 *           `DatabaseConfigOptions`' initializers (tested). No credential: the connection URL is the process's
 *           the Encore database's, read by the generated boot.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: a package ships its own `X$`); ADR 0473 (decision 2); registry gap R-27; gap analysis devx-ops
 *                     "Health checks" (P0, owner D10).
 */
import { RUNNING_ENVIRONMENT_SCHEMA } from "@stackra/config";
import { Duration } from "@stackra/contracts";
import { z } from "zod";

import { CANONICAL_DURATION_SCHEMA } from "#core/constants/canonical-duration-schema.constant";
import { DATABASE_DRIVERS } from "#core/constants/database-drivers.constant";
import { DATABASE_POOL_SCHEMA } from "#core/constants/database-pool-schema.constant";
import { HEALTH_CHECK_SCHEMA } from "#core/constants/health-check-schema.constant";
import { QUERY_GUARD_SCHEMA } from "#core/constants/query-guard-schema.constant";
import { REPLICA_READS_SCHEMA } from "#core/constants/replica-reads-schema.constant";
import { SESSION_TIMEOUTS_SCHEMA } from "#core/constants/session-timeouts-schema.constant";

/** The shipped `DatabaseConfig$`. */
export const DATABASE_CONFIG_SCHEMA = z.object({
  driver: z.enum(DATABASE_DRIVERS).default("postgres"),
  health: HEALTH_CHECK_SCHEMA,
  timeouts: SESSION_TIMEOUTS_SCHEMA,
  pool: DATABASE_POOL_SCHEMA,
  readYourWrites: CANONICAL_DURATION_SCHEMA.default(Duration.seconds(5)),
  region: z
    .string()
    .regex(/^([a-z][a-z0-9-]*)?$/)
    .default(""),
  queries: QUERY_GUARD_SCHEMA,
  replicaReads: REPLICA_READS_SCHEMA,
  hyperdrive: z
    .object({
      binding: z
        .string()
        .regex(/^[A-Z][A-Z0-9_]*$/)
        .default("HYPERDRIVE"),
      // Workers allow six open connections per invocation, fetch subrequests included
      connections: z.int().min(1).max(6).default(4),
      pooledHosts: z.array(z.string().min(1)).default(() => [".hyperdrive.local"]),
    })
    .default(() => ({
      binding: "HYPERDRIVE",
      connections: 4,
      pooledHosts: [".hyperdrive.local"],
    })),
  // an absolute path or nothing; `databaseTlsUrl` adds it as `sslrootcert` (STA-3977 F8)
  tls: z
    .object({
      rootCert: z
        .string()
        .regex(/^(\/[^\0]*)?$/, "Expected an absolute path")
        .default(""),
    })
    .default(() => ({ rootCert: "" })),
  // from STACKRA_ENVIRONMENT only: a deployed one connects with sslmode=verify-full or not at all
  environment: RUNNING_ENVIRONMENT_SCHEMA,
});
