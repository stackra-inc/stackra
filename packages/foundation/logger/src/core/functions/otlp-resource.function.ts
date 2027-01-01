/**
 * Stackra file contract:
 * Purpose: `otlpResource(serviceName, serviceVersion?, environment?)`, the OTLP/JSON resource every log record, span and
 *          metric of this package carries: `service.name`, `service.version` and `deployment.environment` (each when
 *          set) and the `telemetry.sdk.*` attributes that name the exporter.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decision 1); ADR 0147 (amendment of 2026-12-09); the OpenTelemetry resource semantic
 *                     conventions.
 */

/** One string attribute, or none when `value` is empty. */
const attribute = (key: string, value: string): object[] =>
  value === "" ? [] : [{ key, value: { stringValue: value } }];

/**
 * The resource of `serviceName`, at `serviceVersion`, in `environment`.
 *
 * @example
 * otlpResource("orders"); // { attributes: [{ key: "service.name", value: { stringValue: "orders" } }, ...] }
 * otlpResource("orders", "1.4.0", "production"); // adds service.version and deployment.environment
 */
export function otlpResource(serviceName: string, serviceVersion = "", environment = ""): object {
  return {
    attributes: [
      ...attribute("service.name", serviceName),
      ...attribute("service.version", serviceVersion),
      ...attribute("deployment.environment", environment),
      { key: "telemetry.sdk.name", value: { stringValue: "@stackra/logger" } },
      { key: "telemetry.sdk.language", value: { stringValue: "webjs" } },
    ],
  };
}
