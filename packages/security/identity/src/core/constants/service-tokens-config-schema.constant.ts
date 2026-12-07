/**
 * Stackra file contract:
 * Purpose: `SERVICE_TOKENS_CONFIG_SCHEMA`, the shipped schema of `ServiceTokensOptions`: which `ServiceTokens` driver
 *          runs, the issuer, the names of the secrets that hold the service account's key file and its client
 *          credentials, how long before expiry a token is renewed and how long one token request may take, each with its
 *          safe default.
 * Boundary: authored until gen compiles `ServiceTokensOptions` into `#stackra/schemas` (STA-339); exported as
 *           `ServiceTokensConfig$`. A key or a client secret is never a value here, only the name of the secret (ADR
 *           0173). No object-level refinement, so a member's generated schema can `.extend` it.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26); ADR 0173 (secrets are names); ADR 0209 (decision 3); STA-3567.
 */
import { z } from "zod";

import { SERVICE_TOKENS_DRIVERS } from "#core/constants/service-tokens-drivers.constant";

/** A secret's name, never its value. */
const SECRET_NAME = z.string().regex(/^[A-Z][A-Z0-9_]*$/, "Expected a secret name (UPPER_SNAKE)");

// shortcut: authored until gen compiles this package's ServiceTokensOptions into #stackra/schemas; replace with STA-339.
/** The shipped `ServiceTokensConfig$`. */
export const SERVICE_TOKENS_CONFIG_SCHEMA = z.object({
  driver: z.enum(SERVICE_TOKENS_DRIVERS).default("zitadel"),
  issuer: z
    .string()
    .regex(/^(|https?:\/\/[^\s/]+(\/\S*)?)$/, "Expected empty or the issuer's http(s) URL")
    .default(""),
  keySecret: SECRET_NAME.default("IDENTITY_SERVICE_ACCOUNT_KEY"),
  credentialsSecret: SECRET_NAME.default("IDENTITY_SERVICE_CLIENT_CREDENTIALS"),
  skewSeconds: z.number().int().min(0).max(3600).default(60),
  timeoutSeconds: z.number().int().min(1).max(120).default(10),
});
