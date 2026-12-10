/**
 * Stackra file contract:
 * Purpose: `METRIC_ATTRIBUTE_LIMITS`, the bounds every `Metrics` driver holds attributes to, so an id, a person's data
 *          or a free-form value can never become a metric label: the key endings that are never a label (`…Id`,
 *          `…Email`, `…Token`), the exact keys that are never one (`url.full`, `client.address`), the longest string
 *          value kept, and the number of attribute sets one metric may hold before new ones fold into the overflow set.
 * Boundary: data only; `boundMetricAttributes` applies the key and value rules, the OTLP driver of @stackra/logger the
 *           series limit. Key endings match a key lower case with letters and digits only (`scope_id`, `scopeId` and
 *           `scope.id` all read `scopeid`). The overflow attribute is OpenTelemetry's (`otel.metric.overflow`), so a
 *           dashboard sees the overflow as the SDKs report it.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (decision 3: ids and codes, never values; amendment 2026-12-09, STA-3957: bounded metric
 *                     label cardinality); ADR 0184 (decision 1: OpenTelemetry); OpenTelemetry metrics SDK
 *                     (cardinality limits).
 */

/** The bounds. */
export const METRIC_ATTRIBUTE_LIMITS = Object.freeze({
  /** Key endings that are never a label: identifiers and personal or secret values have unbounded values. */
  deniedEndings: Object.freeze([
    "id",
    "ids",
    "uuid",
    "email",
    "phone",
    "phonenumber",
    "token",
    "secret",
    "password",
    "useragent",
    "ipaddress",
    "sessionid",
  ]),
  /** Exact keys that are never a label: OpenTelemetry attributes that are per request, not per route. */
  deniedKeys: Object.freeze([
    "url.full",
    "url.query",
    "url.path",
    "http.target",
    "client.address",
    "client.port",
    "network.peer.address",
    "user_agent.original",
    "enduser.id",
    "db.query.text",
    "db.statement",
  ]),
  /** The longest string value kept as a label; a longer one is free-form text, not a code. */
  maxValueLength: 128,
  /** The attribute sets one metric holds before every new set folds into the overflow set. */
  maxSeriesPerMetric: 1000,
  /** The attribute the overflow set carries, alone. */
  overflowAttribute: "otel.metric.overflow",
});
