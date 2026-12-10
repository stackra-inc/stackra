/**
 * Stackra file contract:
 * Purpose: `TENANT_STORES_CONFIG_SCHEMA`, the zod schema this package ships for `TenantStoresConfig` (exported as
 *          `TenantStoresConfig$`): the driver of each tenant store (`directory`, `members`, `profile`, `tokens`,
 *          `placement`, `shares`) and the running environment. A deployed environment (`isDeployedEnvironment` of
 *          @stackra/config: `preview`, `staging`, `production`) refuses a `memory` store, so `buildConfig` (and with
 *          it boot) fails with `ConfigInvalidError` naming the field.
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults; they equal `TenantStoresOptions`' initializers (tested). Each store field is an open,
 *           non-empty driver name, not `z.enum` of this package's names: a product may select its own durable driver
 *           of the port (`tokens: records_scope_tokens`, Figentra OS), which this package cannot list. The name is
 *           checked where every driver is known, as for `identity.approvalChallenges`: the container refuses a name
 *           no candidate of the merged driver table has (`UnresolvedPortError` at boot, listing the drivers), and a
 *           product's own config subclass is typed by `DriverName<Port>` and gets gen's `z.enum` of the names it found
 *           (ADR 0541, amendment of 2026-12-09). `environment` is the closed
 *           `StackraEnvironment` list and comes only from `STACKRA_ENVIRONMENT` in the runtime (the one reader,
 *           STA-2844): a runway value or a test value cannot set it. The refusal is a refinement of the object, so
 *           `.shape` stays readable. It has no override: a deployment that wants memory is not a deployment. It
 *           refuses `memory` only, so a product's own driver counts as durable in a deployed environment.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decisions 1 and 5, second slice; amendment of 2026-12-09: product drivers); ADR 0294
 *                     (decisions 16 and 26); ADR 0266 (decision 2); ADR 0296 (amendment 2026-11-26); STA-2844; STA-2798
 *                     (the same refusal for the action stores); STA-4009.
 */
import { refuseDevOnly, RUNNING_ENVIRONMENT_SCHEMA } from "@stackra/config";
import { z } from "zod";

/**
 * One tenant store's driver name, `memory` by default.
 *
 * reason: a product registers its own driver of the port beside `memory` and `postgres` (ADR 0541, amendment of
 * 2026-12-09), so the name is checked by the container against the merged driver table, not here.
 */
const storeDriver = () => z.string().min(1).default("memory");

/** The shipped `TenantStoresConfig$`. */
export const TENANT_STORES_CONFIG_SCHEMA = z
  .object({
    directory: storeDriver(),
    members: storeDriver(),
    profile: storeDriver(),
    tokens: storeDriver(),
    placement: storeDriver(),
    shares: storeDriver(),
    // the one closed list (@stackra/config): a typo fails config, never runs as dev
    environment: RUNNING_ENVIRONMENT_SCHEMA,
  })
  .superRefine(
    refuseDevOnly("tenancy.tenant_stores", {
      directory: {
        why: "keeps the tenants in one process and loses them on restart",
        select: "postgres",
      },
      members: {
        why: "keeps each tenant's members and invitations in one process and loses them on restart",
        select: "postgres",
      },
      profile: {
        why: "keeps each tenant's profile in one process and loses them on restart",
        select: "postgres",
      },
      tokens: {
        why: "keeps the tenant tokens of anonymous links and feeds in one process and loses them on restart",
        select: "postgres",
      },
      placement: {
        why: "keeps each tenant's region and cell in one process and loses them on restart",
        select: "postgres",
      },
      shares: {
        why: "keeps the cross-tenant shares in one process and loses them on restart",
        select: "postgres",
      },
    }),
  );
