/**
 * Stackra file contract:
 * Purpose: `TRACING_DEFAULTS`, what `emitTracing` binds when an app's configuration asks for tracing (A8): the port
 *          (`Tracer` of `@stackra/contracts`), the package whose manifest lists its driver (`@stackra/logger`), the
 *          driver name (`otlp`) and the collector the generated file names as the default backend (`signoz`, the
 *          self-hosted one of the 4 Dec rulings).
 * Boundary: names only. No host, port or URL is written here or in any generated file: the collector's address is
 *           runway's `config.logger.otlp.endpoint` of each environment (Runway provisions the collector and writes it),
 *           and its auth headers are a secret by name (`OtlpConfig.headersSecret`). The driver class, its constructor
 *           tokens and the config key are read from the logger's manifest, never from here.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decision 1: OTLP for every signal); ADR 0173 (secrets by name); the loop 1 amendment of
 *                     2026-12-04 (ruling 7: self-hosted observability defaults; A8: gen wires the OTLP driver, K and W2).
 */

/** The tracing defaults gen reads. */
export const TRACING_DEFAULTS = {
  /** The port the app's `createApp` reads (`container.has(Tracer)`). */
  port: { name: "Tracer", from: "@stackra/contracts" },
  /** The package whose manifest lists the port's drivers and the config they take. */
  provider: "@stackra/logger",
  /** The driver gen binds: OTLP over HTTP, which every self-hosted collector accepts. */
  driver: "otlp",
  /** The default backend's name, for the generated file's comment; its address is configuration (ruling 7). */
  collector: "signoz",
} as const;
