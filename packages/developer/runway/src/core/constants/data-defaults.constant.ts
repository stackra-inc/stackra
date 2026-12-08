/**
 * Stackra file contract:
 * Purpose: `DATA_DEFAULTS`, the one documented home of every Figentra Data default (ADR 0544 decision 5): what a
 *          cluster file and a database's `data` block take for a field they leave out. Cluster level: Postgres and
 *          Pigsty versions, the settings fixed at creation (C collation, UTF8, checksums, no VIP), replication and
 *          failover, the settings profile, the pooler, the extension allowlist and preload, backups, the maintenance
 *          window, monitoring thresholds, the HAProxy service ports and deletion protection. Database level: the name
 *          template, schemas, the role profile per `DataRoleKind`, rotation days, the pool, Hyperdrive and deletion
 *          protection.
 * Boundary: data only, frozen. A change to a default is a reviewed change to this constant (configuration, not code;
 *           the operator console edits cluster and database files, never this). The extension allowlist omits
 *           `btree_gin` and `uuid-ossp` until ADR 0544's amendment of ADR 0160 is accepted and `PostgresExtension`
 *           gains them. No value here is a secret: credentials are vault names in each file.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 1, 3, 5, 6, 9, 10, 12, 13; proposed, STA-3616); ADR 0160 (decision 2);
 *                     ADR 0186; ADR 0473; ADR 0542 (decision 3: Hyperdrive caching off).
 */

/** The defaults, cluster then database. */
export const DATA_DEFAULTS = Object.freeze({
  cluster: Object.freeze({
    /** The Postgres major every node runs. */
    version: "18",
    /** The Pigsty release the inventory is rendered for; an upgrade is a reviewed change with a staging run first. */
    pigstyVersion: "v4.6.0",
    /** Settings that cost a rebuild to change (decision 1). */
    // oxlint-disable-next-line unicorn/text-encoding-identifier-case -- Postgres's encoding name (UTF8), not a Node.js encoding
    creation: Object.freeze({ collate: "C", ctype: "C", encoding: "UTF8", checksums: true }),
    /** No layer-2 address across Hetzner locations: HAProxy on every node routes instead (decision 3). */
    vip: false,
    replication: Object.freeze({
      synchronous: false,
      maxLagBytes: 64 * 1024 * 1024,
      maxLagSeconds: 60,
    }),
    failover: Object.freeze({ rto: "norm", rpoBytes: 1024 * 1024, failsafe: true }),
    settings: Object.freeze({ profile: "oltp", overrides: Object.freeze({}) }),
    pooler: Object.freeze({
      defaultMode: "transaction",
      maxClientConn: 2000,
      defaultPoolSize: 20,
      reservePoolSize: 5,
      maxPreparedStatements: 200,
      queryWaitTimeout: 120,
      authQuery: true,
    }),
    extensions: Object.freeze({
      allowlist: Object.freeze([
        "pgcrypto",
        "citext",
        "pg_trgm",
        "btree_gist",
        "ltree",
        "vector",
        "postgis",
        "pg_stat_statements",
      ]),
      preload: Object.freeze(["pg_stat_statements", "auto_explain"]),
    }),
    /** Pigsty's HAProxy services (decision 3). */
    endpoints: Object.freeze({ primary: 5433, replica: 5434, default: 5436, offline: 5438 }),
    backup: Object.freeze({
      repository: "r2",
      full: "weekly",
      diff: "daily",
      retentionFull: 5,
      pitrDays: 14,
      cipher: "aes-256-cbc",
      drill: "weekly",
      archiveTimeoutSeconds: 60,
    }),
    maintenance: Object.freeze({
      day: "sunday",
      start: "03:00",
      minutes: 120,
      timeZone: "Europe/Berlin",
      minorUpgrades: "window",
    }),
    monitoring: Object.freeze({
      lagSeconds: 60,
      lagBytes: 64 * 1024 * 1024,
      fullBackupMaxDays: 8,
      drillMaxDays: 8,
      connectionsPercent: 80,
      diskPercent: 80,
      xidAge: 1_000_000_000,
      longTransactionMinutes: 10,
      poolWaitSeconds: 5,
    }),
    /** The Patroni REST port Pigsty configures on every node. */
    patroniPort: 8008,
    deletionProtection: true,
  }),
  database: Object.freeze({
    /** The live name; `{database}` and `{environment}` are replaced (`dataDatabaseName`). */
    nameTemplate: "{database}_{environment}",
    schemas: Object.freeze(["public"]),
    extensionsSchema: "extensions",
    deletionProtection: true,
    pool: Object.freeze({ mode: "transaction" }),
    hyperdrive: Object.freeze({ enabled: false, originConnectionLimit: 20, caching: false }),
    /** The role profile, per `DataRoleKind`; a database's `roles` overrides it field by field. */
    roles: Object.freeze({
      owner: Object.freeze({ enabled: true }),
      migrator: Object.freeze({
        enabled: true,
        connectionLimit: 5,
        statementTimeout: "0",
        lockTimeout: "10s",
        idleInTransactionTimeout: "5min",
        transactionTimeout: "0",
        rotateDays: 90,
      }),
      app: Object.freeze({
        enabled: true,
        connectionLimit: 100,
        statementTimeout: "30s",
        lockTimeout: "5s",
        idleInTransactionTimeout: "60s",
        transactionTimeout: "60s",
        rotateDays: 30,
      }),
      hd: Object.freeze({
        enabled: true,
        connectionLimit: 40,
        statementTimeout: "30s",
        lockTimeout: "5s",
        idleInTransactionTimeout: "60s",
        transactionTimeout: "60s",
        rotateDays: 30,
      }),
      ro: Object.freeze({
        enabled: true,
        connectionLimit: 10,
        statementTimeout: "60s",
        lockTimeout: "5s",
        idleInTransactionTimeout: "60s",
        transactionTimeout: "120s",
        rotateDays: 90,
      }),
      analytics: Object.freeze({
        enabled: false,
        connectionLimit: 5,
        statementTimeout: "15min",
        lockTimeout: "5s",
        idleInTransactionTimeout: "5min",
        transactionTimeout: "30min",
        rotateDays: 90,
      }),
    }),
    /** How long the replaced alternate keeps its login after a rotation, in hours (decision 9). */
    rotationGraceHours: 24,
  }),
});
