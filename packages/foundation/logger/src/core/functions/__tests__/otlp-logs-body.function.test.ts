/**
 * Stackra file contract:
 * Purpose: unit tests of `otlpLogsBody`: one resource (`service.name`, `service.version` and `deployment.environment`
 *          when set, and the SDK attributes), one `@stackra/logger` scope, and per record the time in nanoseconds, the
 *          severity number and text, the record's trace and span ids in its own `traceId` and `spanId`, the event as
 *          body, and the channel, the request, tenant and actor ids and the fields as attributes.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0184 (decisions 1 and 2); ADR 0147 (amendment of 2026-12-09: one
 *                     correlation id).
 */
import { describe, expect, it } from "@stackra/testing";

import { LogLevel } from "#contracts/enums/log-level.enum";
import { otlpLogsBody } from "#core/functions/otlp-logs-body.function";

const RECORD = {
  time: "2026-10-25T09:00:00.000Z",
  level: LogLevel.Warn,
  event: "orders.draft_priced",
  channel: "orders",
  fields: { lines: 3 },
};

const SDK = [
  { key: "telemetry.sdk.name", value: { stringValue: "@stackra/logger" } },
  { key: "telemetry.sdk.language", value: { stringValue: "webjs" } },
];

describe("otlpLogsBody", () => {
  it("writes the export request", () => {
    expect(otlpLogsBody([RECORD], "orders")).toEqual({
      resourceLogs: [
        {
          resource: {
            attributes: [{ key: "service.name", value: { stringValue: "orders" } }, ...SDK],
          },
          scopeLogs: [
            {
              scope: { name: "@stackra/logger" },
              logRecords: [
                {
                  timeUnixNano: `${Date.parse(RECORD.time)}000000`,
                  severityNumber: 13,
                  severityText: "WARN",
                  body: { stringValue: "orders.draft_priced" },
                  attributes: [
                    { key: "log.channel", value: { stringValue: "orders" } },
                    { key: "lines", value: { intValue: "3" } },
                  ],
                },
              ],
            },
          ],
        },
      ],
    });
  });

  it("joins a record to its span and request, and names the version and environment", () => {
    const traceId = "4bf92f3577b34da6a3ce929d0e0e4736";
    const spanId = "00f067aa0ba902b7";
    const body = otlpLogsBody(
      [{ ...RECORD, requestId: "req_1", traceId, spanId, scopeId: "scp_a", actorId: "usr_1" }],
      "orders",
      "1.4.0",
      "production",
    ) as {
      resourceLogs: {
        resource: { attributes: unknown[] };
        scopeLogs: { logRecords: Record<string, unknown>[] }[];
      }[];
    };
    const [resource] = body.resourceLogs;
    expect(resource?.resource.attributes).toEqual([
      { key: "service.name", value: { stringValue: "orders" } },
      { key: "service.version", value: { stringValue: "1.4.0" } },
      { key: "deployment.environment", value: { stringValue: "production" } },
      ...SDK,
    ]);
    const record = resource?.scopeLogs[0]?.logRecords[0];
    expect(record).toMatchObject({ traceId, spanId });
    expect(record?.["attributes"]).toEqual([
      { key: "log.channel", value: { stringValue: "orders" } },
      { key: "requestId", value: { stringValue: "req_1" } },
      { key: "scopeId", value: { stringValue: "scp_a" } },
      { key: "actorId", value: { stringValue: "usr_1" } },
      { key: "lines", value: { intValue: "3" } },
    ]);
  });

  it("leaves service.name out when empty", () => {
    const body = otlpLogsBody([], "") as {
      resourceLogs: { resource: { attributes: unknown[] } }[];
    };
    expect(body.resourceLogs[0]?.resource.attributes).toEqual(SDK);
  });
});
