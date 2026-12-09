/**
 * Stackra file contract:
 * Purpose: `WorkersPackagePreset`, what the Workers target adds for a service that installs one package
 *          (`WORKERS_PACKAGE_PRESETS`): the service config defaults that select the package's Workers drivers, by config
 *          key, and the secrets those drivers read, which the service binds from the Cloudflare Secrets Store, each with
 *          the form of the value a local dev run generates for it.
 * Boundary: type only; names, driver names and value forms, never a value.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 4, 8 and 9); ADR 0188 (amendment of 2026-12-08); ADR 0173; STA-3671.
 */

/** The Workers preset of one package. */
export type WorkersPackagePreset = {
  /**
   * The service config defaults, config key to its fields, in the shape of `WORKERS_SERVICE_CONFIG`
   * (`{ "tenancy.tenant_keys": { driver: "secret", store: "postgres" } }`).
   */
  readonly config: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  /**
   * The secrets the selected drivers read by name, each bound from the Secrets Store on Workers, to the form of the
   * value a local dev run generates when the workspace has none: `{random}` stands for 32 random bytes, base64url
   * (`{ STACKRA_TENANT_ROOT_KEYS: "r1:{random}" }`).
   */
  readonly secrets: Readonly<Record<string, string>>;
};
