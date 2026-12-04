/**
 * Stackra file contract:
 * Purpose: `AMBIENT_ENV_NAMES`, the standard variables a package reads only as an optional, non-secret fallback of a
 *          value runway sets (today `OTEL_EXPORTER_OTLP_ENDPOINT`, `OtlpConfig.fallbackEndpoint` of
 *          `@stackra/logger`). `envOf` lists each as a `public` row.
 * Boundary: names only. `public` is the manifest's one non-secret kind that runway's secret sync skips
 *           (`deploy-plan.function.ts`), so a service hosting the package is never asked to put the name in its sops
 *           scope. It reaches no bundle: an app's `define` map takes runway's public vars by prefix (`VITE_`,
 *           `EXPO_PUBLIC_`, `RENDERER_VITE_`), never manifest rows. A name here must hold no secret: a collector's
 *           headers stay a secret by name, never listed.
 * Runtime: isomorphic
 * Governing contract: ADR 0173 (amendment 2026-11-04: the env section); ADR 0231 (decision 4); the boot-seeds review
 *                     of 2026-12-04 (M3: the endpoint variable is not a secret).
 */

/** Ambient, non-secret variable names, listed as `public` env rows. */
export const AMBIENT_ENV_NAMES: ReadonlySet<string> = new Set(["OTEL_EXPORTER_OTLP_ENDPOINT"]);
