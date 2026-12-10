/**
 * Stackra file contract:
 * Purpose: `ACCESS_LOG_CONFIG_SCHEMA`, the zod schema this package ships for `AccessLogConfig` (exported as
 *          `AccessLogConfig$`): which sink runs, how many days a record is kept, and which data classes fail closed.
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults and a host's generated schema can `.extend` it; the defaults equal `AccessLogOptions`'
 *           initializers (tested). The retention floor is 90 days and the default 400, about the thirteen months hot
 *           that ADR 0212 decision 6 keeps. `failClosed` defaults to financial, health and regulated (the special
 *           categories and regulator-issued identifiers, STA-1300), the classes whose read must not be served unlogged (ADR 0409); a market pack or a tenant's
 *           deployment narrows or widens it through runway's `config.access_log` layer. `auditRetentionDays` defaults
 *           to 2555 days (seven years) with a floor of 365, so a SOC 2 period always stays; config overrides it
 *           (STA-1579, STA-3977 F6), and `PurgeAuditLogAction` enforces it. `exportUrl` is an HTTPS URL or unset, and
 *           `exportToken` is the `ACCESS_LOG_EXPORT_TOKEN` secret, never a value. `chainKey` and `previousChainKeys`
 *           are the `STACKRA_AUDIT_CHAIN_KEY` and `STACKRA_AUDIT_CHAIN_KEY_PREVIOUS` secrets (runway's `hmac-key`
 *           format, made by `runway secrets ensure`); a deployed environment (`preview`, `staging`, `production`, from
 *           `STACKRA_ENVIRONMENT` in the runtime only) refuses an empty `chainKey`, so boot fails rather than write
 *           chains anyone with table access could recompute (STA-3977 F1). The refusal is a refinement of the object,
 *           so `.shape` stays readable.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: a package ships its own `X$`); ADR 0212 (decision 6: retention; amendment
 *                     of 2026-12-09: keyed chains); ADR 0409 (fail-closed classes, STA-821); ADR 0173; ADR 0541
 *                     (amendment of 2026-12-09: deployed refusals); STA-1579 (audit retention and export); STA-3977.
 */
import { isDeployedEnvironment, RUNNING_ENVIRONMENT_SCHEMA } from "@stackra/config";
import { DataClassification, Enum } from "@stackra/contracts";
import { z } from "zod";

import { ACCESS_LOG_SINK_DRIVERS } from "#core/constants/access-log-sink-drivers.constant";

/** The audit retention floor in days: one SOC 2 observation period, whatever a host sets. */
const AUDIT_RETENTION_FLOOR_DAYS = 365;

/** The shipped `AccessLogConfig$`. */
export const ACCESS_LOG_CONFIG_SCHEMA = z
  .object({
    sink: z.enum(ACCESS_LOG_SINK_DRIVERS).default("postgres"),
    retentionDays: z.number().int().min(90).default(400),
    failClosed: z
      .array(
        z.enum(Enum.values(DataClassification) as [DataClassification, ...DataClassification[]]),
      )
      .default([
        DataClassification.Financial,
        DataClassification.Health,
        DataClassification.Regulated,
      ]),
    auditRetentionDays: z.number().int().min(AUDIT_RETENTION_FLOOR_DAYS).default(2555),
    exportUrl: z.union([z.url({ protocol: /^https$/ }), z.literal("")]).default(""),
    exportToken: z.string().default(""),
    commandAuditScope: z.union([z.string().regex(/^scp_[0-9a-z]{26}$/), z.literal("")]).default(""),
    chainKey: z.string().default(""),
    previousChainKeys: z.string().default(""),
    // the one closed list (@stackra/config): a typo fails config, never runs as dev
    environment: RUNNING_ENVIRONMENT_SCHEMA,
  })
  .superRefine((value, context) => {
    // a deployed chain is keyed: without the key, anyone who can write the table can recompute a valid chain
    if (isDeployedEnvironment(value.environment) && value.chainKey.trim() === "")
      context.addIssue({
        code: "custom",
        path: ["chainKey"],
        message:
          `an unkeyed audit chain can be rewritten by anyone with table access, so ${value.environment} ` +
          "refuses it: declare STACKRA_AUDIT_CHAIN_KEY (hmac-key) in the runway vault and run runway secrets ensure",
      });
  });
