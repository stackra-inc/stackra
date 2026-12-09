/**
 * Stackra file contract:
 * Purpose: `VENDOR_SDK_HOMES`, the telemetry vendor SDKs and the only members that may depend on or import each one:
 *          crash reporting, logging, tracing and product analytics stay behind a port, so a vendor sits in its driver
 *          package and nowhere else (ADR 0020 decision 1, ADR 0147: "packages carry no vendor SDK"). `checkMember`
 *          reads it for the manifests (the per-member sibling of `FORBIDDEN_DEPENDENCIES`), and the oxlint boundary
 *          preset repeats the same names and homes as `no-restricted-imports` patterns for the source.
 * Boundary: data only. A pattern ending in `*` matches by prefix (`@sentry/*` is every `@sentry/` package,
 *           `@opentelemetry/sdk-*` every OpenTelemetry SDK, `posthog-*` both PostHog SDKs); any other is the exact
 *           name. A home is a member directory. Adding a home is an architecture change: name the ADR on its line.
 * Runtime: node
 * Governing contract: ADR 0020 (decision 1; enforcement); ADR 0147 (enforcement); ADR 0184; STA-3950.
 */

/** Each vendor SDK pattern and the member directories allowed to use it. */
export const VENDOR_SDK_HOMES: Readonly<Record<string, readonly string[]>> = {
  // The Sentry reporter driver (ADR 0232 decision 8) and the Vite plugin's source-map upload (ADR 0465).
  "@sentry/*": ["packages/foundation/errors", "packages/developer/vite-plugin"],
  // Logging and tracing vendors: the logger's drivers only (ADR 0147, ADR 0184).
  pino: ["packages/foundation/logger"],
  "pino-*": ["packages/foundation/logger"],
  winston: ["packages/foundation/logger"],
  "dd-trace": ["packages/foundation/logger"],
  "@opentelemetry/sdk-*": [
    "packages/foundation/logger",
    "packages/infrastructure/infra-observability",
  ],
  // Product analytics and flags: the analytics and feature-flag drivers (ADR 0020).
  "posthog-*": ["packages/cross-cutting/analytics", "packages/state/feature-flags"],
};
