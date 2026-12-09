/**
 * Stackra file contract:
 * Purpose: `ACCESS_LOG_CONFIG_SCHEMA`, the zod schema this package ships for `AccessLogConfig` (exported as
 *          `AccessLogConfig$`): which sink runs, how many days a record is kept, and which data classes fail closed.
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults and a host's generated schema can `.extend` it; the defaults equal `AccessLogOptions`'
 *           initializers (tested). The retention floor is 90 days and the default 400, about the thirteen months hot
 *           that ADR 0212 decision 6 keeps. `failClosed` defaults to financial, health and regulated (the special
 *           categories and regulator-issued identifiers, STA-1300), the classes whose read must not be served unlogged (ADR 0409); a market pack or a tenant's
 *           deployment narrows or widens it through runway's `config.access_log` layer. `auditRetentionDays` has no
 *           default on purpose: the owner states it (STA-1579); unset means kept without limit. `exportUrl` is an
 *           HTTPS URL or unset, and `exportToken` is the `ACCESS_LOG_EXPORT_TOKEN` secret, never a value.
 *           `exportTimeout` is how long one export batch may wait for the collector (a `Duration` up to five minutes,
 *           10 seconds by default: `OUTBOUND_DEFAULTS.timeout`).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: a package ships its own `X$`); ADR 0212 (decision 6: retention); ADR 0409
 *                     (fail-closed classes, STA-821); ADR 0173; STA-1579 (audit retention and export); ADR 0260
 *                     (amendment 2026-12-09, STA-3923: `exportTimeout`).
 */
import { DataClassification, Enum } from "@stackra/contracts";
import type { Duration } from "@stackra/contracts";
import { isOutboundTimeout, OUTBOUND_DEFAULTS } from "@stackra/transport";
import { z } from "zod";

import { ACCESS_LOG_SINK_DRIVERS } from "#core/constants/access-log-sink-drivers.constant";

/** The shipped `AccessLogConfig$`. */
export const ACCESS_LOG_CONFIG_SCHEMA = z.object({
  sink: z.enum(ACCESS_LOG_SINK_DRIVERS).default("postgres"),
  retentionDays: z.number().int().min(90).default(400),
  failClosed: z
    .array(z.enum(Enum.values(DataClassification) as [DataClassification, ...DataClassification[]]))
    .default([
      DataClassification.Financial,
      DataClassification.Health,
      DataClassification.Regulated,
    ]),
  auditRetentionDays: z.number().int().min(1).exactOptional(),
  exportUrl: z.union([z.url({ protocol: /^https$/ }), z.literal("")]).default(""),
  exportToken: z.string().default(""),
  // The export sink's wait for the collector, checked at boot (ADR 0260 O2).
  exportTimeout: z
    .custom<Duration>(isOutboundTimeout, { message: "exportTimeout is a Duration up to 5 minutes" })
    .default(OUTBOUND_DEFAULTS.timeout),
  commandAuditScope: z.union([z.string().regex(/^scp_[0-9a-z]{26}$/), z.literal("")]).default(""),
});
