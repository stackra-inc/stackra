/**
 * Stackra file contract:
 * Purpose: `ServiceTokensOptions`, the shape of `ServiceTokensConfig`: which `ServiceTokens` driver runs (`zitadel`,
 *          the JWT profile, by default; `client_credentials` as the fallback), the issuer this service signs in at,
 *          the names of the secrets that hold its service account's key file and its client credentials, how long
 *          before expiry a token is renewed, and how long one token request may take.
 * Boundary: a shape class; it registers this package's own schema (`SERVICE_TOKENS_CONFIG_SCHEMA`) when the module
 *           loads. The key and the client secret are read from the secret store by name when a token is needed (a
 *           Worker secret on the Workers target), never kept here. Server only: never part of a browser build.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 26); ADR 0173; ADR 0209 (decision 3); STA-3567.
 */
import "#core/types/service-tokens-driver-names.type";

import type { DriverName } from "@stackra/container";
import { Int, registerSchemas, Schema } from "@stackra/validation";

import type { ServiceTokens } from "#contracts/ports/service-tokens.port";
import { SERVICE_TOKENS_CONFIG_SCHEMA } from "#core/constants/service-tokens-config-schema.constant";

/**
 * The service token settings.
 *
 * @example
 * export class ServiceTokensConfig extends BaseServiceTokensConfig {
 *   override issuer = "https://id.stackra.app";
 * }
 */
export class ServiceTokensOptions extends Schema {
  /** Seconds before a token's expiry at which it is renewed instead of reused. */
  @Int({
    min: 0,
    max: 3600,
  })
  skewSeconds = 60;

  /** Seconds one token request may take before it counts as unavailable. */
  @Int({
    min: 1,
    max: 120,
  })
  timeoutSeconds = 10;

  /**
   * Which `ServiceTokens` driver runs: `zitadel` (the JWT profile, the default: the key never goes on the wire),
   * `client_credentials` (the fallback where a key file cannot be held) or `memory` (tests).
   */
  driver: DriverName<ServiceTokens> = "zitadel";

  /** The issuer's base URL (`https://id.stackra.app`), the same as the bearer issuer; empty until runway sets it. */
  issuer = "";

  /** The name of the secret holding the service account's ZITADEL key file (JSON), read by the `zitadel` driver. */
  keySecret = "IDENTITY_SERVICE_ACCOUNT_KEY";

  /**
   * The name of the secret holding the service account's client credentials (JSON: `clientId`, `clientSecret`), read by
   * the `client_credentials` driver.
   */
  credentialsSecret = "IDENTITY_SERVICE_CLIENT_CREDENTIALS";
}

registerSchemas([[ServiceTokensOptions, SERVICE_TOKENS_CONFIG_SCHEMA]]);
