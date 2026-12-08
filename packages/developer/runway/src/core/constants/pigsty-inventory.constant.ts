/**
 * Stackra file contract:
 * Purpose: `PIGSTY_INVENTORY`, the fixed facts `renderPigstyInventory` and `parsePigstyInventory` share about Pigsty's
 *          declarative inventory (ADR 0544 decisions 2, 5 and 10): the name of the var that carries Runway's own part
 *          of a cluster file (the fields Pigsty has no parameter for), the cluster-level Pigsty vars Runway writes
 *          and so can read back, the etcd and admin group names, the backup repository's name, and the Pigsty package
 *          that installs each approved extension that is not part of Postgres's contrib.
 * Boundary: data only. A var outside `clusterVars` in a deployed inventory is a field Runway cannot express, which
 *           `parsePigstyInventory` refuses by name. No entry names or holds a secret: Pigsty's passwords reach the
 *           admin node as an extra-vars file at run time, never through the inventory.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 2, 5, 10; proposed, STA-3616); Pigsty v4.6 parameter reference.
 */

/** The inventory facts. */
export const PIGSTY_INVENTORY = Object.freeze({
  /** The cluster var that holds Runway's part of the cluster file; Pigsty ignores a var it does not know. */
  runwayVar: "runway",
  /** The etcd group. */
  etcdGroup: "etcd",
  /** The admin node's group (Pigsty's infra module). */
  infraGroup: "infra",
  /** The pgBackRest repository name the cluster selects with `pgbackrest_method`. */
  backupRepository: "r2",
  /** The repository path inside the bucket. */
  backupPath: "/pgbackrest",
  /** Every cluster-level var Runway writes; anything else in a deployed inventory is refused on import. */
  clusterVars: Object.freeze([
    "pg_cluster",
    "pg_version",
    "pg_conf",
    "pg_lc_collate",
    "pg_lc_ctype",
    "pg_encoding",
    "pg_checksum",
    "pg_vip_enabled",
    "pg_rto",
    "pg_rpo",
    "pg_libs",
    "pg_extensions",
    "pg_parameters",
    "pg_hba_rules",
    "pgbouncer_auth_query",
    "pgbackrest_method",
    "pgbackrest_repo",
    "pg_databases",
    "pg_users",
    "runway",
  ]),
  /** Host vars Runway writes on a data node. */
  hostVars: Object.freeze(["pg_seq", "pg_role", "nodename"]),
  /** The Pigsty package of each approved extension outside contrib; contrib ships with Postgres. */
  packages: Object.freeze({ vector: "pgvector", postgis: "postgis" }) as Readonly<
    Record<string, string>
  >,
});
