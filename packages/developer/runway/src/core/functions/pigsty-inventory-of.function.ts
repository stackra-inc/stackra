/**
 * Stackra file contract:
 * Purpose: `pigstyInventoryOf`, the Pigsty inventory of a cluster and its databases as a plain object: cluster vars,
 *          hosts, etcd and infra groups, `pg_databases` with `revokeconn`, `pg_users` without any password, HBA rules
 *          (per database, its own login groups only: `hostssl` + SCRAM from the private network, and SCRAM on the
 *          local socket PgBouncer uses) and the pgBackRest repository (ADR 0544 decisions 1 to 7).
 * Boundary: pure; no password is ever written: app logins get theirs over SQL as SCRAM verifiers.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 1, 2, 3, 5, 6, 7, 9, 10, 12; Contract; proposed, STA-3616); Pigsty v4.6.
 */
import { Enum } from "@stackra/contracts";

import { PIGSTY_INVENTORY } from "#core/constants/pigsty-inventory.constant";
import { DataRoleKind } from "#core/enums/data-role-kind.enum";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { dataDatabaseName } from "#core/functions/data-database-name.function";
import { derivedParameters } from "#core/functions/derived-parameters.function";
import { dataManagedComment } from "#core/functions/data-managed-comment.function";
import { dataRoleProfile } from "#core/functions/data-role-profile.function";
import { dataRoleName } from "#core/functions/data-role-name.function";
import { runwayPartOf } from "#core/functions/runway-part-of.function";
import type { DataCluster } from "#core/types/data-cluster.type";
import type { DataDatabase } from "#core/types/data-database.type";

/**
 * The inventory as a plain object (what the YAML text holds).
 *
 * @example
 * pigstyInventoryOf(euMain, [mainDb]).all.children["eu-main"].vars.pg_rto; // "norm"
 */
export function pigstyInventoryOf(
  cluster: DataCluster,
  databases: readonly DataDatabase[],
): { all: { vars: Record<string, unknown>; children: Record<string, unknown> } } {
  if (cluster.driver === "neon")
    throw new RunwayInvalidError(`cluster ${cluster.key}`, [
      { path: "driver", message: `Pigsty inventory rendering applies to self-hosted clusters only, not neon` },
    ]);
  const pgDatabases: Record<string, unknown>[] = [];
  const pgUsers: Record<string, unknown>[] = [];
  const hba: Record<string, unknown>[] = [];
  for (const { database, environment, name } of placements(cluster, databases)) {
    const comment = dataManagedComment(database.resource, environment);
    const owner = dataRoleName(name, DataRoleKind.Owner);
    const schemas = [...new Set([...database.schemas, database.extensionsSchema])];
    pgDatabases.push({
      name,
      owner,
      comment,
      template: "template0",
      encoding: cluster.creation.encoding,
      lc_collate: cluster.creation.collate,
      lc_ctype: cluster.creation.ctype,
      ...(database.locale.provider === "icu"
        ? { locale_provider: "icu", icu_locale: database.locale.locale }
        : {}),
      revokeconn: true,
      connlimit: database.connectionLimit ?? -1,
      schemas,
      extensions: database.extensions.map((entry) => ({
        name: typeof entry === "string" ? entry : entry.name,
        schema: database.extensionsSchema,
      })),
      pgbouncer: true,
      pool_mode: database.pool.mode,
      pool_size: database.pool.size ?? cluster.pooler.defaultPoolSize,
    });
    // The owner and every group never log in; alternates log in once a rotation gives them a password.
    pgUsers.push({ name: owner, login: false, comment });
    const kinds = loginKinds(database);
    const members: string[] = [];
    for (const kind of Enum.values(DataRoleKind)) {
      if (kind === DataRoleKind.Owner) continue;
      const group = dataRoleName(name, kind);
      pgUsers.push({ name: group, login: false, comment });
      const on = kinds.includes(kind);
      const profile = dataRoleProfile(database, kind);
      for (const alternate of [`${group}_a`, `${group}_b`]) {
        pgUsers.push({
          name: alternate,
          login: on,
          pgbouncer: false,
          connlimit: profile.connectionLimit,
          roles: [group],
        });
        if (on) members.push(`+${group}`);
      }
    }
    const users = [...new Set(members)].join(",");
    // No enabled login kind: no rule, rather than a rule with an empty user list Pigsty would render as invalid.
    if (users !== "")
      hba.push(
        {
          title: `${name}: its own roles from the private network (HAProxy, tunnels), over TLS with SCRAM`,
          db: name,
          user: users,
          addr: "intra",
          auth: "ssl",
        },
        {
          // PgBouncer reaches Postgres over the node's Unix socket, which `intra` (a host rule) does not cover and
          // which cannot carry TLS: SCRAM only, the database's own roles only (ADR 0544 decision 9, "local PgBouncer").
          title: `${name}: its own roles through the local PgBouncer socket, with SCRAM`,
          db: name,
          user: users,
          addr: "local",
          auth: "pwd",
        },
      );
  }

  const packages = [
    ...new Set(
      cluster.extensions.allowlist
        .map((entry) => PIGSTY_INVENTORY.packages[entry.split("@")[0] ?? entry])
        .filter((name): name is string => name !== undefined),
    ),
  ];
  const parameters: Record<string, unknown> = { ...derivedParameters(cluster) };
  for (const [name, value] of Object.entries(cluster.settings.overrides)) parameters[name] = value;
  const hosts: Record<string, unknown> = {};
  for (const [index, node] of cluster.nodes.entries())
    hosts[node.privateIp] = { pg_seq: index + 1, pg_role: node.role, nodename: node.name };

  const byName = new Map<string, string>(cluster.nodes.map((node) => [node.name, node.privateIp]));
  if (cluster.admin.node !== undefined)
    byName.set(cluster.admin.node.name, cluster.admin.node.privateIp);
  const etcdHosts: Record<string, unknown> = {};
  for (const [index, member] of cluster.etcd.members.entries()) {
    const ip = byName.get(member);
    if (ip !== undefined) etcdHosts[ip] = { etcd_seq: index + 1 };
  }

  const repository = PIGSTY_INVENTORY.backupRepository;
  const children: Record<string, unknown> = {
    [PIGSTY_INVENTORY.etcdGroup]: { hosts: etcdHosts, vars: { etcd_cluster: "etcd" } },
    [cluster.key]: {
      hosts,
      vars: {
        pg_cluster: cluster.key,
        pg_version: Number(cluster.version),
        pg_conf: `${cluster.settings.profile}.yml`,
        pg_lc_collate: cluster.creation.collate,
        pg_lc_ctype: cluster.creation.ctype,
        pg_encoding: cluster.creation.encoding,
        pg_checksum: cluster.creation.checksums,
        pg_vip_enabled: cluster.vip,
        pg_rto: cluster.failover.rto,
        pg_rpo: cluster.failover.rpoBytes,
        pg_libs: cluster.extensions.preload.join(", "),
        pg_extensions: packages,
        pg_parameters: parameters,
        pg_hba_rules: hba,
        pgbouncer_auth_query: cluster.pooler.authQuery,
        pgbackrest_method: repository,
        pgbackrest_repo: {
          [repository]: {
            type: "s3",
            ...(cluster.backup.endpoint === undefined
              ? {}
              : { s3_endpoint: cluster.backup.endpoint }),
            s3_region: "auto",
            ...(cluster.backup.bucket === undefined ? {} : { s3_bucket: cluster.backup.bucket }),
            s3_uri_style: "path",
            path: PIGSTY_INVENTORY.backupPath,
            bundle: "y",
            cipher_type: cluster.backup.cipher,
            retention_full_type: "count",
            retention_full: cluster.backup.retentionFull,
          },
        },
        pg_databases: pgDatabases,
        pg_users: pgUsers,
        [PIGSTY_INVENTORY.runwayVar]: runwayPartOf(cluster),
      },
    },
  };
  if (cluster.admin.node !== undefined)
    children[PIGSTY_INVENTORY.infraGroup] = {
      hosts: { [cluster.admin.node.privateIp]: { infra_seq: 1 } },
    };
  return {
    all: {
      vars: {
        version: cluster.pigstyVersion,
        pg_admin_username: cluster.admin.username,
        ...(cluster.admin.node === undefined ? {} : { admin_ip: cluster.admin.node.privateIp }),
      },
      children,
    },
  };
}

/** Every (database, environment) pair placed on `cluster`, sorted by live name. */
function placements(
  cluster: DataCluster,
  databases: readonly DataDatabase[],
): { database: DataDatabase; environment: string; name: string }[] {
  const found: { database: DataDatabase; environment: string; name: string }[] = [];
  for (const database of databases)
    for (const [environment, key] of Object.entries(database.cluster))
      if (key === cluster.key)
        found.push({ database, environment, name: dataDatabaseName(database, environment) });
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  return found.sort((left, right) => left.name.localeCompare(right.name));
}

/** The login kinds of a database that are on: `hd` only with Hyperdrive, `analytics` only when enabled. */
function loginKinds(database: DataDatabase): DataRoleKind[] {
  return Enum.values(DataRoleKind).filter(
    (kind) =>
      kind !== DataRoleKind.Owner &&
      dataRoleProfile(database, kind).enabled &&
      (kind !== DataRoleKind.Hd || database.hyperdrive.enabled),
  );
}
