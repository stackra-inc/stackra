/**
 * Stackra file contract:
 * Purpose: `otlpLogsBody(records, serviceName, serviceVersion?, environment?)`, the OTLP/JSON `ExportLogsServiceRequest`
 *          for a batch of records: one resource (`otlpResource`: `service.name`, `service.version` and
 *          `deployment.environment` when set), one scope (`@stackra/logger`), and per record its time in nanoseconds,
 *          its severity, its trace and span ids in the record's own `traceId` and `spanId` fields (so a backend joins
 *          the line to its span), the event as the body, and the channel, the request id, the tenant, the actor and the
 *          fields as attributes.
 * Boundary: pure. The records were redacted by the logger before they reached a reporter, so their fields are written
 *           as they are.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decisions 1 and 2); ADR 0147 (decision 3: attributes carry no values beyond the
 *                     dictionary; amendment of 2026-12-09: one correlation id); the OTLP/JSON encoding (`LogRecord`
 *                     `traceId` and `spanId`, hex).
 */
import { LogLevel } from "#contracts/enums/log-level.enum";
import type { LogRecord } from "#contracts/types/log-record.type";
import { otlpResource } from "#core/functions/otlp-resource.function";
import { otlpValue } from "#core/functions/otlp-value.function";

/** OpenTelemetry severity numbers by level. */
const SEVERITY: Readonly<Record<LogLevel, number>> = {
  [LogLevel.Debug]: 5,
  [LogLevel.Info]: 9,
  [LogLevel.Warn]: 13,
  [LogLevel.Error]: 17,
};

/**
 * The id attributes of `record` (`requestId`, `scopeId`, `actorId`, the names its spans carry, ADR 0147 decision 3),
 * each only when the record has it.
 */
function idAttributes(record: LogRecord): object[] {
  const ids: [string, string | undefined][] = [
    ["requestId", record.requestId],
    ["scopeId", record.scopeId],
    ["actorId", record.actorId],
  ];
  return ids.flatMap(([key, value]) =>
    value === undefined ? [] : [{ key, value: { stringValue: value } }],
  );
}

/**
 * The export request of `records`.
 *
 * @example
 * await fetch(`${endpoint}/v1/logs`, { method: "POST", body: JSON.stringify(otlpLogsBody(batch, "orders")) });
 */
export function otlpLogsBody(
  records: readonly LogRecord[],
  serviceName: string,
  serviceVersion = "",
  environment = "",
): object {
  return {
    resourceLogs: [
      {
        resource: otlpResource(serviceName, serviceVersion, environment),
        scopeLogs: [
          {
            scope: { name: "@stackra/logger" },
            logRecords: records.map((record) => ({
              timeUnixNano: `${BigInt(Date.parse(record.time)) * 1_000_000n}`,
              severityNumber: SEVERITY[record.level],
              severityText: record.level.toUpperCase(),
              ...(record.traceId === undefined ? {} : { traceId: record.traceId }),
              ...(record.spanId === undefined ? {} : { spanId: record.spanId }),
              body: { stringValue: record.event },
              attributes: [
                { key: "log.channel", value: { stringValue: record.channel } },
                ...idAttributes(record),
                ...Object.entries(record.fields).map(([key, value]) => ({
                  key,
                  value: otlpValue(value),
                })),
              ],
            })),
          },
        ],
      },
    ],
  };
}
