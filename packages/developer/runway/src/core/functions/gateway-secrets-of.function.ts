/**
 * Stackra file contract:
 * Purpose: `gatewaySecretsOf(settings)`, the secrets the product's API gateway is uploaded with (STA-3827), secret name
 *          to the deploy job variable it is read from: `STACKRA_EDGE_SIGNING_KEYS` (from `gateway.auth.signingKeys`)
 *          when the gateway signs anything (`auth.mode: verify`, or a rate limit on any level, whose admission is
 *          signed), and `OTEL_EXPORTER_OTLP_HEADERS` (from `gateway.telemetry.headersSecret`) when the collector needs
 *          headers. A gateway with neither carries no secret, as before.
 * Boundary: pure; names only, never a value. The values are read by the deploy like any member's secrets (its runway's
 *           secrets, else the job's environment), and a missing one is refused before anything ships.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-09); ADR 0209 (amendment of 2026-12-09); ADR 0437 (decision 4);
 *                     ADR 0173 (secrets by name); STA-3827.
 */
import type { CloudflareWorkersSettings } from "#core/types/cloudflare-workers-settings.type";

/** The secret the gateway signs with: the services' edge signing keys (EdgeConfig's default secret name). */
const SIGNING_KEYS = "STACKRA_EDGE_SIGNING_KEYS";

/** The OpenTelemetry collector headers secret (`key=value,key2=value2`). */
const OTLP_HEADERS = "OTEL_EXPORTER_OTLP_HEADERS";

/**
 * The gateway's secrets, secret name to job variable.
 *
 * @example
 * gatewaySecretsOf(settings); // { STACKRA_EDGE_SIGNING_KEYS: "STACKRA_EDGE_SIGNING_KEYS" } with auth.mode: verify
 */
export function gatewaySecretsOf(
  settings: Pick<CloudflareWorkersSettings, "gateway">,
): Readonly<Record<string, string>> {
  const { auth, telemetry, requestLimits, routes } = settings.gateway;
  const limited =
    requestLimits.rateLimit !== undefined ||
    Object.values(routes).some(
      (route) =>
        route !== false &&
        (route.requestLimits?.rateLimit !== undefined ||
          Object.values(route.endpoints ?? {}).some(
            (endpoint) => endpoint.rateLimit !== undefined,
          )),
    );
  return {
    ...(auth.mode === "verify" || limited ? { [SIGNING_KEYS]: auth.signingKeys } : {}),
    ...(telemetry.headersSecret === undefined ? {} : { [OTLP_HEADERS]: telemetry.headersSecret }),
  };
}
