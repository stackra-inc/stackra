/**
 * Stackra file contract:
 * Purpose: `HttpForecasterDriver`, the `http` driver of the `Forecaster` port: it checks a query, posts it to the
 *          region's `tools-forecast` image (`POST <baseUrl>/forecast` with `{series, horizon, frequency, models?}`) and
 *          returns the `[{id, model, timestamps, mean, lo80, hi80}]` rows it answers.
 * Boundary: implements the port only; `outboundFetch`, no SDK. `reports.forecast.baseUrl` is the `ToolEndpoint` of the
 *           `forecast` tool. The image takes no token inside the private namespace, so `reports.forecast.tokenSecret`
 *           is optional: when it names a secret, its value is read at call time from the runtime's `SecretStore` and
 *           sent as a bearer token (ADR 0173), and is never logged, kept or put in an error. A series and the service's
 *           reply body never appear in an error either. The call waits `reports.forecast.timeout` (30 s by default) for
 *           the service's response; a hang, an unreachable service and an error status are all
 *           `ForecastUnavailableError` (the port's documented refusal), keeping the transport's refusal
 *           (`request_timed_out`, `upstream_unreachable`, `upstream_failed` or `upstream_refused`) as its cause. A
 *           `POST` without an `Idempotency-Key` is sent once.
 * Runtime: node
 * Governing contract: ADR 0492 (decision 8); ADR 0173 (secrets from the runtime secret store); ADR 0142; ADR 0294
 *                     (decisions 16 and 17); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import type { SecretStore } from "@stackra/config/contracts";
import { Driver } from "@stackra/container";
import { isRefusal } from "@stackra/errors";
import { outboundFetch, RequestTimedOutError, requireOk } from "@stackra/transport";

import { Forecaster } from "#contracts/ports/forecaster.port";
import type { ForecastQuery } from "#contracts/types/forecast-query.type";
import type { ForecastRow } from "#contracts/types/forecast-row.type";
import type { ReportsConfig } from "#node/config/reports.config";
import { ForecastQueryInvalidError } from "#node/errors/forecast-query-invalid.error";
import { ForecastUnavailableError } from "#node/errors/forecast-unavailable.error";
import { checkForecastQuery } from "#node/functions/check-forecast-query.function";
import { forecastRowsOf } from "#node/functions/forecast-rows-of.function";

/** Throws the refusal of an unanswerable forecast for `reason`, keeping the failure that caused it, if any. */
function unavailable(reason: string, cause?: unknown): never {
  throw ForecastUnavailableError.create({ driver: "http", reason }, { cause });
}

/** Throws the refusal for a call that got no answer: too slow (`request_timed_out`) or not reachable. */
function noAnswer(error: unknown): never {
  return unavailable(
    isRefusal(error, RequestTimedOutError)
      ? "the forecast service did not answer in time"
      : "the forecast service could not be reached",
    error,
  );
}

/**
 * Forecasts on the region's StatsForecast service.
 *
 * @example
 * // runway.yaml: config.reports.forecast: { baseUrl: "http://forecast.gcc.tools.acme.internal:8080" }
 * // generated wiring: { port: Forecaster, selectedBy: "config:reports.forecaster", candidates: { http: … }, deps: { http: [ReportsConfig, SecretStore] } }
 */
export class HttpForecasterDriver extends Driver(Forecaster) {
  /** The service origin and the optional token secret name. */
  private readonly settings: ReportsConfig["forecast"];

  /** Where the token is read from at call time. */
  private readonly secrets: SecretStore;

  /**
   * @param config - the reports configuration (`forecast`).
   * @param secrets - the runtime's secret store.
   */
  constructor(config: ReportsConfig, secrets: SecretStore) {
    super();
    this.settings = config.forecast;
    this.secrets = secrets;
  }

  /**
   * Implements `Forecaster.forecast`, documented there.
   *
   * @throws ForecastQueryInvalidError for a malformed query, or one the service refuses.
   * @throws ForecastUnavailableError when the service is not configured, does not answer in `reports.forecast.timeout`
   *         or at all, answers an error status or answers badly (the transport's refusal is its cause).
   */
  async forecast(query: ForecastQuery): Promise<readonly ForecastRow[]> {
    checkForecastQuery(query);
    const { baseUrl, tokenSecret, timeout } = this.settings;
    if (baseUrl === null) unavailable("reports.forecast.baseUrl is not configured");
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (tokenSecret !== null) {
      const token = this.secrets.get(tokenSecret);
      if (token === undefined || token === "")
        unavailable(`the token secret ${tokenSecret} is not bound`);
      headers.authorization = `Bearer ${token}`;
    }
    const { series, horizon, frequency, models } = query;
    const response = await outboundFetch(`${baseUrl.replace(/\/+$/, "")}/forecast`, {
      name: "reports.forecast",
      timeout,
      method: "POST",
      headers,
      body: JSON.stringify({
        series,
        horizon,
        frequency,
        ...(models === undefined ? {} : { models }),
      }),
    }).catch(noAnswer);
    if (response.status === 400)
      throw ForecastQueryInvalidError.create({ reason: "the forecast service refused the query" });
    // any other error status: the transport's catalogued refusal is kept as the cause of the port's own
    await requireOk(response).catch((error: unknown) =>
      unavailable(`the forecast service answered ${response.status}`, error),
    );
    const reply = (await response
      .json()
      .catch(() => unavailable("the forecast service answered no JSON"))) as unknown;
    return (
      forecastRowsOf(reply) ?? unavailable("the forecast service answered an unreadable shape")
    );
  }
}
