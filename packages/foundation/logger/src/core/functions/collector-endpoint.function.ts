/**
 * Stackra file contract:
 * Purpose: `collectorEndpoint(config, warn?)`, the collector the OTLP drivers send to: runway's `endpoint` when it sets
 *          one, else the ambient `fallbackEndpoint` (read from `OTEL_EXPORTER_OTLP_ENDPOINT`) when it is a URL, else
 *          none.
 * Boundary: pure apart from the one warning. The variable is ambient, not deliberate configuration, so a malformed
 *           value never fails boot: it is ignored and one line naming the variable (never its value) is printed once
 *           per value per process. A malformed runway `endpoint` still fails at `buildConfig`, since the schema checks
 *           it. The URL rule is the schema's own `endpoint` rule, so the two cannot drift.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decision 2); the loop 1 amendment of 2026-12-04 (A8, question 3); the boot-seeds
 *                     review of 2026-12-04 (M2: a malformed ambient variable is ignored with a warning).
 */
import type { OtlpConfig } from "#config/otlp.config";
import { OTLP_CONFIG_SCHEMA } from "#core/constants/otlp-config-schema.constant";

/** The variable `OtlpConfig` reads `fallbackEndpoint` from, named in the warning. */
const VARIABLE = "OTEL_EXPORTER_OTLP_ENDPOINT";

/** The malformed values already warned about, so three drivers sharing one config print one line. */
const warned = new Set<string>();

/** Prints the warning on the process's error stream. */
function printWarning(line: string): void {
  // oxlint-disable-next-line no-console -- reason: the drivers' own config is unusable, so no reporter can carry it
  console.warn(line);
}

/**
 * The collector's base URL, or `""` when nothing is to be sent.
 *
 * @param config - the built OTLP configuration.
 * @param warn - where the one warning line goes; the console by default.
 * @example
 * collectorEndpoint(buildConfig(OtlpConfig, { env: process.env, values: runway })); // "https://otlp.example.test"
 */
export function collectorEndpoint(
  config: Pick<OtlpConfig, "endpoint" | "fallbackEndpoint">,
  warn: (line: string) => void = printWarning,
): string {
  // Runway's value always wins; the schema has already refused a malformed one.
  if (config.endpoint !== "") return config.endpoint;
  const fallback = config.fallbackEndpoint.trim();
  if (fallback === "") return "";
  if (OTLP_CONFIG_SCHEMA.shape.endpoint.safeParse(fallback).success) return fallback;
  if (!warned.has(fallback)) {
    warned.add(fallback);
    warn(
      `@stackra/logger: ${VARIABLE} is not a URL, so it is ignored and OTLP sends nothing; set it to the ` +
        "collector's URL or set runway's config.logger.otlp.endpoint",
    );
  }
  return "";
}
