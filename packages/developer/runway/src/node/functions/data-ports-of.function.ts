/**
 * Stackra file contract:
 * Purpose: `dataPortsOf(cluster, env)`, the drivers one `runway data` run acts through, chosen from the cluster file's
 *          `driver` and the job's environment (ADR 0544 Contract): the `neon` provisioner and cluster layer over Neon's
 *          REST API v2 for `driver: "neon"`, or the `pigsty` provisioner composing `postgres` (or `postgres` alone)
 *          over a psql admin session, the `pigsty` cluster layer (Patroni), pgBackRest backups, the self-hosted vault
 *          (`infisical`), and Cloudflare Hyperdrive when the job carries a Cloudflare token.
 * Boundary: builds drivers only; nothing connects until a port is called. Credentials are read by NAME from `env`
 *           (`cluster.apiKey` for Neon; `cluster.admin.secrets.adminUrl` for self-hosted) only when a port call runs.
 *           Hyperdrive is left out when `CLOUDFLARE_API_TOKEN` is absent; a plan then reads no Hyperdrive state and an
 *           apply that needs it says which variable is missing.
 * Runtime: node
 * Governing contract: ADR 0544 (decisions 7, 8; Contract; proposed, STA-3616); ADR 0238; ADR 0173.
 */
import type { DataCluster } from "#core/types/data-cluster.type";
import { CloudflareHyperdriveConfigsDriver } from "#node/drivers/cloudflare-hyperdrive-configs.driver";
import { InfisicalVaultWriterDriver } from "#node/drivers/infisical-vault-writer.driver";
import { NeonDatabaseClusterDriver } from "#node/drivers/neon-database-cluster.driver";
import { NeonDatabaseProvisionerDriver } from "#node/drivers/neon-database-provisioner.driver";
import { PgbackrestDatabaseBackupsDriver } from "#node/drivers/pgbackrest-database-backups.driver";
import { PigstyDatabaseClusterDriver } from "#node/drivers/pigsty-database-cluster.driver";
import { PigstyDatabaseProvisionerDriver } from "#node/drivers/pigsty-database-provisioner.driver";
import { PostgresDatabaseProvisionerDriver } from "#node/drivers/postgres-database-provisioner.driver";
import { psqlConnector } from "#node/functions/psql-connector.function";
import { secretOf } from "#node/functions/secret-of.function";
import type { DataRunPorts } from "#node/types/data-run-ports.type";
import type { SqlConnector } from "#node/types/sql-connector.type";

/**
 * The drivers for `cluster`.
 *
 * @example
 * const ports = dataPortsOf(euMain, process.env);
 * const live = await readDataLive(declared, ports);
 */
export function dataPortsOf(
  cluster: DataCluster,
  env: Readonly<Record<string, string | undefined>> = process.env,
): DataRunPorts {
  const vault = new InfisicalVaultWriterDriver();
  vault.env = env;
  const hyperdrive =
    env["CLOUDFLARE_API_TOKEN"] === undefined ? undefined : new CloudflareHyperdriveConfigsDriver();
  if (hyperdrive !== undefined) hyperdrive.env = env;

  if (cluster.driver === "neon") {
    const provisioner = new NeonDatabaseProvisionerDriver(cluster);
    provisioner.env = env;
    const layer = new NeonDatabaseClusterDriver();
    layer.env = env;
    return {
      provisioner,
      cluster: layer,
      vault,
      ...(hyperdrive === undefined ? {} : { hyperdrive }),
    };
  }

  // The admin session opens on first use, so the URL is read only by a command that needs SQL.
  let connector: SqlConnector | undefined;
  const connect: SqlConnector = (database) => {
    connector ??= psqlConnector(secretOf(env, cluster.admin.secrets.adminUrl));
    return connector(database);
  };
  const sql = Object.assign(new PostgresDatabaseProvisionerDriver(), { connect });
  if (cluster.driver === "postgres")
    return { provisioner: sql, vault, ...(hyperdrive === undefined ? {} : { hyperdrive }) };
  const layer = new PigstyDatabaseClusterDriver();
  layer.env = env;
  return {
    provisioner: Object.assign(new PigstyDatabaseProvisionerDriver(), { sql }),
    vault,
    cluster: layer,
    backups: new PgbackrestDatabaseBackupsDriver(),
    ...(hyperdrive === undefined ? {} : { hyperdrive }),
  };
}
