/**
 * Stackra file contract:
 * Purpose: `renderPigstyInventory(cluster, databases)`, the Pigsty inventory of one cluster (`pigsty/<key>.yml`, ADR
 *          0544 decision 2), as YAML text: `pigstyInventoryOf`'s plain object with a header. The cluster group carries the
 *          Pigsty vars the cluster file maps to one for one (`pg_cluster`, `pg_version`, `pg_conf`, the settings fixed
 *          at creation, `pg_vip_enabled`, `pg_rto`, `pg_rpo`, `pg_libs`, `pg_extensions`, `pg_parameters`,
 *          `pg_hba_rules`, `pgbouncer_auth_query`, `pgbackrest_method` and `pgbackrest_repo`), the `pg_databases` and
 *          `pg_users` entries of every database placed on the cluster in any environment, and a `runway` var with the
 *          rest of the cluster file, so `parsePigstyInventory` reads the declaration back exactly. The etcd and
 *          infra groups name their members.
 * Boundary: pure; the text is stable (sorted databases and users, fixed key order), so a re-render of an unchanged
 *           declaration is byte-identical and a hand edit shows up as drift. It never writes a `password`, an R2 key
 *           or a cipher passphrase: Pigsty's passwords and the repository's `s3_key`, `s3_key_secret` and
 *           `cipher_pass` reach the admin node as an extra-vars file from the vault at run time (decision 2), and a
 *           test fails on any `password` key. App roles are never members of Pigsty's shared `dbrole_*` roles, their
 *           alternates are not in PgBouncer's user list (`pgbouncer: false`, the auth query finds them), and every
 *           database is rendered with `revokeconn: true`.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 1, 2, 3, 5, 6, 7, 9, 10, 12; Contract; proposed, STA-3616); Pigsty v4.6.
 */
import { stringify } from "yaml";

import { pigstyInventoryOf } from "#core/functions/pigsty-inventory-of.function";
import type { DataCluster } from "#core/types/data-cluster.type";
import type { DataDatabase } from "#core/types/data-database.type";

/**
 * The inventory text.
 *
 * @example
 * writeFileSync("pigsty/eu-main.yml", renderPigstyInventory(euMain, databases));
 */
export function renderPigstyInventory(
  cluster: DataCluster,
  databases: readonly DataDatabase[],
): string {
  const header = `# Rendered by runway data render from the cluster file ${cluster.key} and its databases (ADR 0544).\n# Never edit by hand: a hand edit is drift. No password is held here; they come from the vault at run time.\n`;
  return header + stringify(pigstyInventoryOf(cluster, databases), { lineWidth: 0 });
}
