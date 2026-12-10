/**
 * Stackra file contract:
 * Purpose: `AccessLogOptions`, the shape of `AccessLogConfig`: which sink runs, the retention the purge job
 *          enforces, the data classes that fail closed, the stated retention of the write audit, and where the audit
 *          export posts.
 * Boundary: a shape class; it registers this package's own schema (`ACCESS_LOG_CONFIG_SCHEMA`) for itself when the
 *           module loads, so `buildConfig(AccessLogConfig)` validates with no generated file. The sink is a
 *           `DriverName<AccessLogSink>` field, so a typo is a type error. Deploy-time values, and one secret by name
 *           (`ACCESS_LOG_EXPORT_TOKEN`, from the secret store), and the audit chain keys by name
 *           (`STACKRA_AUDIT_CHAIN_KEY`, `STACKRA_AUDIT_CHAIN_KEY_PREVIOUS`). `auditRetentionDays` defaults to seven
 *           years with a one-year floor, and `PurgeAuditLogAction` enforces it (STA-1579, STA-3977 F6). The running
 *           environment comes from `STACKRA_ENVIRONMENT` in the runtime only; a deployed one refuses an empty chain
 *           key and an unresolved platform audit scope (STA-3977 F1, F2).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 26); ADR 0146 as amended; ADR 0212 (decisions 3 and 6, amendment of
 *                     2026-12-09); ADR 0409 (fail-closed classes; regulated added by STA-1300); ADR 0173 (secrets are
 *                     names); ADR 0541 (amendment of 2026-12-09); STA-1579; STA-3977.
 */
import "#core/types/access-log-sink-driver-names.type";

import { Secret, StackraEnvironment } from "@stackra/config";
import type { DriverName } from "@stackra/container";
import { DataClassification } from "@stackra/contracts";
import { Int, registerSchemas, Schema } from "@stackra/validation";

import type { AccessLogSink } from "#contracts/ports/access-log-sink.port";
import { ACCESS_LOG_CONFIG_SCHEMA } from "#core/constants/access-log-config-schema.constant";

/**
 * The access log's settings.
 *
 * @example
 * export class AccessLogConfig extends BaseAccessLogConfig {
 *   override retentionDays = 730;
 * }
 */
export class AccessLogOptions extends Schema {
  /** Days a record is kept before `PurgeAccessLogAction` deletes it; at least 90. */
  @Int({ min: 90 })
  retentionDays = 400;

  /**
   * Days the write audit (`audit_log_entries`) is kept before `PurgeAuditLogAction` deletes it: seven years by default,
   * at least one year (one SOC 2 observation period). A host or runway's `config.access_log` overrides it (STA-1579,
   * STA-3977 F6); the database's purge function refuses a cutoff inside the floor whatever the config says.
   */
  @Int({ min: 365 })
  auditRetentionDays = 2555;

  /**
   * The HMAC-SHA-256 key that signs every new access and audit chain link (STA-3977 F1). Empty in dev and test (links
   * stay plain SHA-256); a deployed environment refuses it empty. Runway makes it once (`hmac-key`).
   */
  @Secret("STACKRA_AUDIT_CHAIN_KEY")
  chainKey = "";

  /**
   * Keys `chainKey` replaced, comma-separated, newest first: they verify the links they signed and never sign a new
   * one. Keep each as long as its links are kept; removing one makes its links fail verification.
   */
  @Secret("STACKRA_AUDIT_CHAIN_KEY_PREVIOUS")
  previousChainKeys = "";

  /** The bearer token the `https` audit export sink sends; empty until the secret is set. */
  @Secret("ACCESS_LOG_EXPORT_TOKEN")
  exportToken = "";

  /**
   * The running environment, read from `STACKRA_ENVIRONMENT` in the runtime only (never a runway or test value,
   * STA-2844). A deployed one (`preview`, `staging`, `production`) refuses an empty `chainKey` at boot, and the
   * Postgres audit trail refuses to start without a platform audit scope.
   */
  environment: StackraEnvironment = StackraEnvironment.Dev;

  /** Which sink driver runs; the names are the driver file prefixes (`postgres`, `memory`). */
  sink: DriverName<AccessLogSink> = "postgres";

  /**
   * The data classes whose read is refused when its access record cannot be written (fail closed); every other class
   * is served and the failure logged. A class marked `@AccessLogged({ failClosed: true })` (a privileged surface)
   * fails closed whatever its classification.
   */
  failClosed: DataClassification[] = [
    DataClassification.Financial,
    DataClassification.Health,
    DataClassification.Regulated,
  ];

  /** The HTTPS endpoint the `https` audit export sink posts NDJSON to; empty until runway sets it. */
  exportUrl = "";

  /**
   * The tenant id (`scp_…`) whose audit chain stores console command entries and platform actions (calls in no tenant,
   * STA-3977 F2): the platform's own operations tenant. Empty, the tenant registry's marked operations tenant is used
   * for platform actions; an audited command is still refused (the write audit is tenant-owned).
   */
  commandAuditScope = "";
}

registerSchemas([[AccessLogOptions, ACCESS_LOG_CONFIG_SCHEMA]]);
