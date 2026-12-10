/**
 * Stackra file contract:
 * Purpose: `AccessLogConfig`, the access log's configuration (key `access_log`): which sink runs, the retention the
 *          purge jobs enforce (access records and the write audit, STA-1579), the audit export endpoint and token, the
 *          audit chain keys, and the running environment (STA-3977).
 * Boundary: a configuration class over `AccessLogOptions`; `env` maps the fields read from the environment to their
 *           variables (`environment` from `STACKRA_ENVIRONMENT`, runtime-only), and runway's `config.access_log`
 *           layer sets values per environment. A host overrides it as `class AccessLogConfig extends
 *           BaseAccessLogConfig` with `override` members only; a custom sink class is a host
 *           `@Replaces(AccessLogSink)`, not a config value.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 20); ADR 0146 as amended; ADR 0296 (decision 1; amendment
 *                     2026-11-26); ADR 0212 (decisions 3 and 6, amendment of 2026-12-09); STA-1579; STA-3977.
 */
import { Config } from "@stackra/config";

import { AccessLogOptions } from "#core/schemas/access-log-options.schema";

/**
 * The access log's configuration, injected by type and validated once at boot.
 *
 * @example
 * import { AccessLogConfig as BaseAccessLogConfig } from "@stackra/access-log";
 *
 * export class AccessLogConfig extends BaseAccessLogConfig {
 *   override retentionDays = 730;
 * }
 */
export class AccessLogConfig extends Config({
  schema: AccessLogOptions,
  env: {
    sink: "STACKRA_ACCESS_LOG_SINK",
    commandAuditScope: "STACKRA_COMMAND_AUDIT_SCOPE",
    // runtime-only: buildConfig refuses a runway or test value for it and checks it against the closed list
    environment: "STACKRA_ENVIRONMENT",
  },
}) {}
