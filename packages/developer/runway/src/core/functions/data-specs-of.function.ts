/**
 * Stackra file contract:
 * Purpose: `dataSpecsOf(cluster, database, environment)`, everything one declared database needs in one environment,
 *          derived from its cluster file and its `data` block (ADR 0544 decision 6): the database spec (owner,
 *          connection limit, locale from the cluster's creation settings or ICU, lock-down, `managed-by` comment), its
 *          schemas (the extensions schema included), its extensions with their pinned versions, the six role groups
 *          with their login alternates, limits, per-database timeouts and `search_path`, the login references with the
 *          endpoint each URL names, the grant spec, the vault root and, for a Workers target, the Hyperdrive spec. The
 *          vault root is in the vault environment given (`prod` for `production`, STA-3858), the runway environment
 *          when none is. Supports both self-hosted (`pigsty` | `postgres`) and managed (`neon`) clusters.
 * Boundary: pure. It validates the region pin (the database's `region` must be its cluster's) and the placement (the
 *           database must name this cluster for this environment), and refuses an extension outside the cluster's
 *           allowlist, each before any driver call. Endpoints: on self-hosted clusters, `app`, `ro` and `analytics`
 *           connect through the pooled `primary` service while `migrator` and `hd` connect through the direct
 *           `default` service. On Neon clusters, endpoints are resolved from the Neon API at run time (direct
 *           non-pooled for `migrator` and `hd`, pooled for `app`, `ro`, `analytics`), and Hyperdrive connects
 *           directly over TLS on port 5432 without Cloudflare Access credentials.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 3, 6, 7, 9, 10, 15; proposed, STA-3616); ADR 0542 (decision 3); ADR 0525 (amendment of 2026-12-09:
 *                     the vault layout); ADR 0238; STA-3858.
 */
import { Enum } from "@stackra/contracts";

import { DATA_DEFAULTS } from "#core/constants/data-defaults.constant";
import { DataRoleKind } from "#core/enums/data-role-kind.enum";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { assertExtensionAllowed } from "#core/functions/assert-extension-allowed.function";
import { dataDatabaseName } from "#core/functions/data-database-name.function";
import { dataManagedComment } from "#core/functions/data-managed-comment.function";
import { dataRoleProfile } from "#core/functions/data-role-profile.function";
import { dataRoleName } from "#core/functions/data-role-name.function";
import type { DataCluster } from "#core/types/data-cluster.type";
import type { DataDatabase } from "#core/types/data-database.type";
import type { DataSpecs } from "#core/types/data-specs.type";
import type { DatabaseRef } from "#core/types/database-ref.type";
import type { DataRoleRef } from "#core/types/data-role-ref.type";
import type { RoleSpec } from "#core/types/role-spec.type";

/** The login kinds, in creation order (owner first is added separately). */
const LOGIN_KINDS = Enum.values(DataRoleKind).filter(
  (kind): kind is Exclude<DataRoleKind, "owner"> => kind !== DataRoleKind.Owner,
);

/** Kinds whose URL goes through PgBouncer (the `primary` service). */
const POOLED = new Set<DataRoleKind>([DataRoleKind.App, DataRoleKind.Ro, DataRoleKind.Analytics]);

/**
 * The specs of `database` in `environment` on `cluster`.
 *
 * @param vaultEnvironment - the vault environment the logins go to (`vaultLayoutOf(...).vaultEnvironment`); `environment`
 *        when left out.
 * @throws RunwayInvalidError when the database names another cluster (or none) for the environment, its region is not
 *         the cluster's, an extension is outside the allowlist, or it asks for Hyperdrive on a self-hosted cluster
 *         without an origin.
 * @example
 * const specs = dataSpecsOf(euMain, mainDb, "production");
 * specs.database.database; // "pay_production"
 * specs.roles.map((role) => role.role); // ["pay_production_owner", "pay_production_migrator", …]
 * dataSpecsOf(euMain, mainDb, "production", "prod").vault.environment; // "prod"
 */
export function dataSpecsOf(
  cluster: DataCluster,
  database: DataDatabase,
  environment: string,
  vaultEnvironment: string = environment,
): DataSpecs {
  const source = `resources.${database.resource}.data`;
  if (database.cluster[environment] !== cluster.key)
    throw new RunwayInvalidError(source, [
      {
        path: `cluster.${environment}`,
        message: `does not name cluster ${cluster.key} for ${environment}`,
      },
    ]);
  if (database.region !== cluster.region)
    throw new RunwayInvalidError(source, [
      {
        path: "region",
        message: `${database.region} is pinned, but cluster ${cluster.key} is in ${cluster.region} (ADR 0544 decision 15)`,
      },
    ]);
  const name = dataDatabaseName(database, environment);
  const ref: DatabaseRef = {
    cluster: cluster.key,
    region: database.region,
    environment,
    resource: database.resource,
    database: name,
  };
  const owner = dataRoleName(name, DataRoleKind.Owner);
  const schemas = [...new Set([...database.schemas, database.extensionsSchema])];
  const searchPath = database.searchPath ?? schemas;
  const isNeon = cluster.driver === "neon";
  const hosts = isNeon ? [] : cluster.nodes.map((node) => node.privateIp);

  const roles: RoleSpec[] = [
    {
      ...ref,
      role: owner,
      kind: DataRoleKind.Owner,
      alternates: [],
      enabled: true,
      connectionLimit: -1,
      settings: {},
    },
  ];
  const logins: DataRoleRef[] = [];
  for (const kind of LOGIN_KINDS) {
    const profile = dataRoleProfile(database, kind);
    const role = dataRoleName(name, kind);
    const enabled = profile.enabled && (kind !== DataRoleKind.Hd || database.hyperdrive.enabled);
    roles.push({
      ...ref,
      role,
      kind,
      alternates: [`${role}_a`, `${role}_b`],
      enabled,
      connectionLimit: profile.connectionLimit,
      settings: {
        statement_timeout: profile.statementTimeout,
        lock_timeout: profile.lockTimeout,
        idle_in_transaction_session_timeout: profile.idleInTransactionTimeout,
        transaction_timeout: profile.transactionTimeout,
        search_path: searchPath.join(", "),
      },
      rotateDays: database.roles[kind]?.rotateDays ?? database.rotation[kind] ?? profile.rotateDays,
    });
    if (enabled)
      logins.push({
        ...ref,
        role,
        kind,
        endpoint: {
          hosts,
          port: isNeon
            ? 5432
            : POOLED.has(kind)
              ? cluster.endpoints.primary
              : cluster.endpoints.default,
        },
      });
  }

  const extensions = database.extensions.map((entry) => {
    const requested = typeof entry === "string" ? { name: entry } : entry;
    const pinned = assertExtensionAllowed(requested.name, cluster.extensions.allowlist);
    const version = "version" in requested ? requested.version : pinned;
    return {
      ...ref,
      name: requested.name,
      schema: database.extensionsSchema,
      ...(version === undefined ? {} : { version }),
    };
  });

  let hyperdrive: DataSpecs["hyperdrive"];
  if (database.hyperdrive.enabled) {
    if (isNeon) {
      // Neon's direct (non-pooled) endpoint hostname is resolved from Neon's API at plan/apply time.
      hyperdrive = {
        name: name.replaceAll("_", "-"),
        originHost: "",
        port: 5432,
        database: name,
        user: `${dataRoleName(name, DataRoleKind.Hd)}_a`,
        originConnectionLimit: database.hyperdrive.originConnectionLimit,
        caching: false,
      };
    } else {
      if (cluster.hyperdrive === undefined)
        throw new RunwayInvalidError(source, [
          { path: "hyperdrive", message: `cluster ${cluster.key} declares no hyperdrive origin` },
        ]);
      hyperdrive = {
        name: name.replaceAll("_", "-"),
        originHost: cluster.hyperdrive.originHost,
        accessClientIdName: cluster.hyperdrive.accessClientId,
        accessClientSecretName: cluster.hyperdrive.accessClientSecret,
        database: name,
        user: `${dataRoleName(name, DataRoleKind.Hd)}_a`,
        originConnectionLimit: database.hyperdrive.originConnectionLimit,
        caching: false,
      };
    }
  }

  const creation = isNeon ? DATA_DEFAULTS.cluster.creation : cluster.creation;
  const analytics = database.roles.analytics?.schemas;
  return {
    database: {
      ...ref,
      owner,
      connectionLimit: database.connectionLimit ?? -1,
      locale: {
        provider: database.locale.provider,
        collate: creation.collate,
        ctype: creation.ctype,
        ...(database.locale.provider === "icu" && database.locale.locale !== undefined
          ? { icuLocale: database.locale.locale }
          : {}),
      },
      revokeConnect: true,
      comment: dataManagedComment(database.resource, environment),
      deletionProtection: database.deletionProtection,
    },
    schemas: schemas.map((schema) => ({ ...ref, schema, owner })),
    extensions,
    roles,
    logins,
    grant: {
      ...ref,
      owner,
      schemas: database.schemas,
      extensionsSchema: database.extensionsSchema,
      roles: roles
        .filter((role) => role.kind !== DataRoleKind.Owner && role.enabled)
        .map((role) => ({
          role: role.role,
          kind: role.kind,
          ...(role.kind === DataRoleKind.Analytics && analytics !== undefined
            ? { schemas: analytics }
            : {}),
        })),
    },
    vault: {
      project: database.vault.project,
      environment: vaultEnvironment,
      path: database.vault.path,
    },
    ...(hyperdrive === undefined ? {} : { hyperdrive }),
  };
}
