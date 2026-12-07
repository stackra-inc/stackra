/**
 * Stackra file contract:
 * Purpose: `ServiceTokensConfig`, the configuration of this service's outgoing service tokens (key
 *          `identity.service_tokens`): which `ServiceTokens` driver runs (`zitadel`, the JWT profile, or the
 *          `client_credentials` fallback), the issuer, the names of the secrets holding this service's account key and
 *          client credentials, the renewal skew and the request timeout.
 * Boundary: a configuration class over `ServiceTokensOptions` with no env map; runway's `config.service_tokens` layer
 *           sets the issuer per environment, and the key or the client credentials are the secrets this config names
 *           (by default `IDENTITY_SERVICE_ACCOUNT_KEY` and `IDENTITY_SERVICE_CLIENT_CREDENTIALS`), read from the secret
 *           store (a Worker secret on the Workers target). Read by `ZitadelServiceTokensDriver` and
 *           `ClientCredentialsServiceTokensDriver` only; exported from the root entry, which every server runtime loads,
 *           and still from `./node` for existing imports.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 20); ADR 0146 as amended; ADR 0173; ADR 0209 (decision 3); STA-3567.
 */
import { Config } from "@stackra/config";

import { ServiceTokensOptions } from "#core/schemas/service-tokens-options.schema";

/**
 * The service token configuration.
 *
 * @example
 * import { ServiceTokensConfig as BaseServiceTokensConfig } from "@stackra/identity";
 *
 * export class ServiceTokensConfig extends BaseServiceTokensConfig {
 *   override issuer = "https://id.stackra.app";
 * }
 */
export class ServiceTokensConfig extends Config({ schema: ServiceTokensOptions }) {}
