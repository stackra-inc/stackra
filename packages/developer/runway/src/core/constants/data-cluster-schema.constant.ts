/**
 * Stackra file contract:
 * Purpose: `DATA_CLUSTER_SCHEMA`, the strict discriminated-union schema of a Figentra Data cluster file
 *          (ADR 0544 decision 5): either a self-hosted Postgres cluster (`driver: "pigsty" | "postgres"`, default
 *          `"pigsty"`) with nodes, admin, etcd, HAProxy endpoints, Patroni settings and backups, or a managed Neon
 *          Postgres cluster (`driver: "neon"`) with `project`, `region` / `neonRegion`, `branch`, `pgVersion`,
 *          optional `computeUnits` and `suspendTimeout`, and `apiKey` by secret NAME.
 * Boundary: internal; `parseDataCluster` is its reader. Self-hosted-only fields (`nodes`, `etcd`, `pigstyVersion`,
 *           `endpoints`, `pooler`, `admin`, etc.) are refused on `driver: "neon"` via strict discriminated union.
 *           Credentials appear only as the NAMES of job variables (`admin.secrets`, `hyperdrive.access*`, `apiKey`),
 *           never as values.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 1, 2, 3, 5, 9, 10, 11, 12, 13; proposed, STA-3616); ADR 0354 (regions);
 *                     ADR 0238 (decision 1: Neon); ADR 0173 (secrets by name); ADR 0231.
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { DATA_DEFAULTS } from "#core/constants/data-defaults.constant";
import { NEON_CLUSTER_SCHEMA } from "#core/constants/neon-cluster-schema.constant";
import { DATA_SERVER_PARAMETERS } from "#core/constants/data-server-parameters.constant";
import { REGION_PRESETS } from "#core/constants/region-presets.constant";
import { PigstyRtoProfile } from "#core/enums/pigsty-rto-profile.enum";
import { PoolMode } from "#core/enums/pool-mode.enum";
import { PostgresExtension } from "#core/enums/postgres-extension.enum";
import { RegionKey } from "#core/enums/region-key.enum";

/** The cluster defaults, for brevity below. */
const D = DATA_DEFAULTS.cluster;

/** A lower-case name: a cluster key, a node name, a location. */
const NAME = z.string().regex(/^[a-z][a-z0-9-]*$/, "Expected a lower-case name (eu-main, fsn1)");

/** The NAME of a job variable that holds a secret at run time; never the value. */
const SECRET_NAME = z
  .string()
  .regex(/^[A-Z][A-Z0-9_]*$/, "Expected the name of a job variable (DATA_EU_MAIN_ADMIN_URL)");

/** A vault location: names only (ADR 0544 decision 7). */
const VAULT = z.strictObject({
  project: NAME,
  environment: NAME,
  path: z.string().regex(/^\/[a-z0-9/_-]*$/, "Expected an absolute vault path (/clusters/eu-main)"),
});

/** A server the cluster runs on. */
const NODE = z.strictObject({
  name: NAME,
  role: z.enum(["primary", "replica"]),
  location: NAME,
  class: z.string().min(1),
  privateIp: z.ipv4(),
  dataVolumeGb: z.int().positive().optional(),
  walVolumeGb: z.int().positive().optional(),
});

/** An override value, rendered verbatim into `pg_parameters`. */
const PARAMETER_VALUE = z.union([z.string(), z.number(), z.boolean()]);

/** `name` or `name@version` (a pinned extension). */
const ALLOWED_EXTENSION = z.string().regex(/^[a-z][a-z0-9_-]*(@[0-9][0-9A-Za-z.]*)?$/);

/** Self-hosted Postgres cluster (Pigsty or plain Postgres). */
const SELF_HOSTED_CLUSTER_SCHEMA = z
  .strictObject({
    key: NAME,
    driver: z.enum(["pigsty", "postgres"]),
    pigstyVersion: z
      .string()
      .regex(/^v[0-9]+\.[0-9]+\.[0-9]+$/)
      .default(D.pigstyVersion),
    region: z.enum(Enum.values(RegionKey) as [RegionKey, ...RegionKey[]]),
    jurisdiction: z.string().regex(/^[a-z]{2}$/),
    version: z
      .string()
      .regex(/^[0-9]+$/, "Expected a Postgres major version (18)")
      .default(D.version),
    nodes: z.array(NODE).min(1),
    admin: z.strictObject({
      node: NODE.omit({ role: true, dataVolumeGb: true, walVolumeGb: true }).optional(),
      username: z
        .string()
        .regex(/^[a-z_][a-z0-9_]*$/)
        .default("dbuser_dba"),
      vault: VAULT,
      secrets: z.strictObject({
        adminUrl: SECRET_NAME,
        patroniPassword: SECRET_NAME.optional(),
      }),
    }),
    etcd: z.strictObject({ members: z.array(NAME).min(1) }),
    creation: z
      .strictObject({
        collate: z.string().default(D.creation.collate),
        ctype: z.string().default(D.creation.ctype),
        // oxlint-disable-next-line unicorn/text-encoding-identifier-case -- Postgres's encoding name (UTF8), not a Node.js encoding
        encoding: z.literal("UTF8").default("UTF8"),
        checksums: z.boolean().default(D.creation.checksums),
      })
      .prefault({}),
    vip: z.boolean().default(D.vip),
    replication: z
      .strictObject({
        synchronous: z.boolean().default(D.replication.synchronous),
        maxLagBytes: z.int().positive().default(D.replication.maxLagBytes),
        maxLagSeconds: z.int().positive().default(D.replication.maxLagSeconds),
      })
      .prefault({}),
    failover: z
      .strictObject({
        rto: z
          .enum(Enum.values(PigstyRtoProfile) as [PigstyRtoProfile, ...PigstyRtoProfile[]])
          .default(PigstyRtoProfile.Norm),
        rpoBytes: z.int().min(0).default(D.failover.rpoBytes),
        failsafe: z.boolean().default(D.failover.failsafe),
      })
      .prefault({}),
    settings: z
      .strictObject({
        profile: z.enum(["oltp", "olap", "tiny", "crit"]).default("oltp"),
        overrides: z.record(z.string(), PARAMETER_VALUE).default(() => ({})),
      })
      .prefault({}),
    pooler: z
      .strictObject({
        defaultMode: z
          .enum(Enum.values(PoolMode) as [PoolMode, ...PoolMode[]])
          .default(PoolMode.Transaction),
        maxClientConn: z.int().positive().default(D.pooler.maxClientConn),
        defaultPoolSize: z.int().positive().default(D.pooler.defaultPoolSize),
        reservePoolSize: z.int().min(0).default(D.pooler.reservePoolSize),
        maxPreparedStatements: z.int().min(0).default(D.pooler.maxPreparedStatements),
        queryWaitTimeout: z.int().positive().default(D.pooler.queryWaitTimeout),
        authQuery: z.literal(true).default(true),
      })
      .prefault({}),
    extensions: z
      .strictObject({
        allowlist: z.array(ALLOWED_EXTENSION).default(() => [...D.extensions.allowlist]),
        preload: z
          .array(z.enum(["pg_stat_statements", "auto_explain"]))
          .default(() => [...D.extensions.preload] as ("pg_stat_statements" | "auto_explain")[]),
      })
      .prefault({}),
    endpoints: z
      .strictObject({
        primary: z.int().positive().default(D.endpoints.primary),
        replica: z.int().positive().default(D.endpoints.replica),
        default: z.int().positive().default(D.endpoints.default),
        offline: z.int().positive().default(D.endpoints.offline),
      })
      .prefault({}),
    patroniPort: z.int().positive().default(D.patroniPort),
    hyperdrive: z
      .strictObject({
        originHost: z.string().regex(/^[a-z0-9.-]+$/, "Expected the tunnel host name"),
        accessClientId: SECRET_NAME,
        accessClientSecret: SECRET_NAME,
      })
      .optional(),
    backup: z
      .strictObject({
        repository: z.literal("r2").default("r2"),
        bucket: z
          .string()
          .regex(/^[a-z0-9][a-z0-9-]{1,62}$/)
          .optional(),
        endpoint: z.url().optional(),
        full: z.enum(["daily", "weekly"]).default("weekly"),
        diff: z.enum(["daily", "none"]).default("daily"),
        retentionFull: z.int().min(1).default(D.backup.retentionFull),
        pitrDays: z.int().min(1).default(D.backup.pitrDays),
        cipher: z.literal("aes-256-cbc").default("aes-256-cbc"),
        drill: z.enum(["weekly", "daily"]).default("weekly"),
        archiveTimeoutSeconds: z.int().positive().default(D.backup.archiveTimeoutSeconds),
      })
      .prefault({}),
    maintenance: z
      .strictObject({
        day: z
          .enum(["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"])
          .default("sunday"),
        start: z
          .string()
          .regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/)
          .default(D.maintenance.start),
        minutes: z.int().min(30).max(480).default(D.maintenance.minutes),
        timeZone: z.string().min(1).default(D.maintenance.timeZone),
        minorUpgrades: z.enum(["window", "manual"]).default("window"),
      })
      .prefault({}),
    monitoring: z
      .strictObject({
        lagSeconds: z.int().positive().default(D.monitoring.lagSeconds),
        lagBytes: z.int().positive().default(D.monitoring.lagBytes),
        fullBackupMaxDays: z.int().positive().default(D.monitoring.fullBackupMaxDays),
        drillMaxDays: z.int().positive().default(D.monitoring.drillMaxDays),
        connectionsPercent: z.int().min(1).max(100).default(D.monitoring.connectionsPercent),
        diskPercent: z.int().min(1).max(100).default(D.monitoring.diskPercent),
        xidAge: z.int().positive().default(D.monitoring.xidAge),
        longTransactionMinutes: z.int().positive().default(D.monitoring.longTransactionMinutes),
        poolWaitSeconds: z.int().positive().default(D.monitoring.poolWaitSeconds),
      })
      .prefault({}),
    deletionProtection: z.boolean().default(D.deletionProtection),
  })
  .superRefine((cluster, context) => {
    const issue = (path: (string | number)[], message: string): void =>
      context.addIssue({ code: "custom", path, message });
    // Region: a preset key, with the jurisdiction its preset keeps data in (ADR 0354).
    const preset = REGION_PRESETS[cluster.region];
    if (preset.jurisdiction !== cluster.jurisdiction)
      issue(
        ["jurisdiction"],
        `Region ${cluster.region} keeps data in ${preset.jurisdiction}, not ${cluster.jurisdiction}`,
      );
    // Topology: one primary and at most one streaming replica (ADR 0544 decision 1).
    const primaries = cluster.nodes.filter((node) => node.role === "primary").length;
    const replicas = cluster.nodes.filter((node) => node.role === "replica").length;
    if (primaries !== 1) issue(["nodes"], `Expected exactly one primary, found ${primaries}`);
    if (replicas > 1) issue(["nodes"], `Expected at most one replica, found ${replicas}`);
    const names = [...cluster.nodes.map((node) => node.name), cluster.admin.node?.name].filter(
      (name): name is string => name !== undefined,
    );
    if (new Set(names).size !== names.length) issue(["nodes"], "Node names must be unique");
    // etcd: members are nodes, and a cluster with a replica needs three voters (decision 11).
    for (const [index, member] of cluster.etcd.members.entries())
      if (!names.includes(member))
        issue(["etcd", "members", index], `${member} is not a node or the admin node`);
    if (replicas > 0 && cluster.etcd.members.length < 3)
      issue(
        ["etcd", "members"],
        "A cluster with a replica needs three etcd members (ADR 0544 decision 11)",
      );
    // VIP: there is no layer-2 address across Hetzner locations (decision 1).
    if (cluster.vip && new Set(cluster.nodes.map((node) => node.location)).size > 1)
      issue(
        ["vip"],
        "A VIP cannot span locations; HAProxy on every node routes instead (ADR 0544 decision 3)",
      );
    // Server parameters: the allowlist only (decision 5).
    for (const name of Object.keys(cluster.settings.overrides))
      if (!Object.hasOwn(DATA_SERVER_PARAMETERS, name))
        issue(["settings", "overrides", name], `${name} is not in DATA_SERVER_PARAMETERS`);
    // Extensions: a subset of the one approved list (ADR 0160 decision 2).
    const approved = new Set<string>(Enum.values(PostgresExtension));
    for (const [index, entry] of cluster.extensions.allowlist.entries()) {
      const name = entry.split("@")[0] ?? entry;
      if (!approved.has(name))
        issue(
          ["extensions", "allowlist", index],
          `${name} is not an approved extension (ADR 0160)`,
        );
    }
  });

/** One cluster file: self-hosted (`pigsty` | `postgres`, default `pigsty`) or managed (`neon`). */
export const DATA_CLUSTER_SCHEMA = z.preprocess(
  (document) =>
    typeof document === "object" && document !== null && !("driver" in document)
      ? { ...(document as Record<string, unknown>), driver: "pigsty" }
      : document,
  z.discriminatedUnion("driver", [SELF_HOSTED_CLUSTER_SCHEMA, NEON_CLUSTER_SCHEMA]),
);
