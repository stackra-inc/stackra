/**
 * Stackra file contract:
 * Purpose: `CorsOptions`, the shape of `CorsConfig`: the allowed origins (deployment data, from
 *          `STACKRA_CORS_ALLOWED_ORIGINS`), the methods and request headers a preflight allows, the response headers a
 *          page may read, credentials and the preflight cache time, and the running environment. `OriginGuard` shares
 *          the origin list.
 * Boundary: a shape class; it registers this package's own schema (`CORS_CONFIG_SCHEMA`) when the module loads, so
 *           `buildConfig(CorsConfig)` validates with no generated file. No origin is allowed by default: a
 *           deployment lists its app origins. A deployed environment (`STACKRA_ENVIRONMENT` `preview`, `staging` or
 *           `production`, as the one reader `readEnvironment` of @stackra/config settles it) refuses an `http:` or
 *           loopback origin, since credentials default to on (STA-3919); dev and test keep them.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 26); ADR 0237 (note of 2026-12-09); ADR 0437 (server-check order);
 *                     ADR 0296 (amendment 2026-11-26); STA-2844; STA-3919.
 */
import { StackraEnvironment } from "@stackra/config";
import { Int, registerSchemas, Schema } from "@stackra/validation";

import { CORS_CONFIG_SCHEMA } from "#core/constants/cors-config-schema.constant";

/**
 * The CORS settings.
 *
 * @example
 * export class CorsConfig extends BaseCorsConfig {
 *   override allowedOrigins = ["https://app.acme.example"];
 * }
 */
export class CorsOptions extends Schema {
  /** How long a browser caches a preflight answer, in seconds (0 to 86,400). */
  @Int({
    min: 0,
    max: 86_400,
  })
  maxAgeSeconds = 600;

  /**
   * Exact origins (`https://app.acme.example`) a browser may call from; no wildcard. Dev and test also take
   * `http://localhost:5173`; a deployed environment (`isDeployedEnvironment`: `preview`, `staging`, `production`)
   * refuses `http:` and loopback origins at boot (STA-3919).
   */
  allowedOrigins: string[] = [];

  /** Methods a preflight allows, upper case. */
  allowedMethods: string[] = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"];

  /**
   * Request headers a preflight allows, lower case; keep `CsrfConfig.headerName` here. `x-scope-path` lets a console
   * on another origin choose its scope; it is safe to allow, since the scope step accepts it only inside the caller's
   * grants and refuses it otherwise (STA-3274).
   */
  allowedHeaders: string[] = ["content-type", "authorization", "x-stackra-csrf", "x-scope-path"];

  /**
   * Response headers a page on an allowed origin may read (`Access-Control-Expose-Headers`), lower case:
   * `stackra-scope`, the scope a served call ran in (STA-3274).
   */
  exposedHeaders: string[] = ["stackra-scope"];

  /** Let the BFF cookie travel (`Access-Control-Allow-Credentials: true`). */
  allowCredentials = true;

  /**
   * The running environment, read from `STACKRA_ENVIRONMENT` in the runtime only (never a runway or test value: the
   * values layer refuses it, STA-2844). It decides whether `allowedOrigins` may hold an `http:` or loopback origin.
   */
  environment: StackraEnvironment = StackraEnvironment.Dev;
}

registerSchemas([[CorsOptions, CORS_CONFIG_SCHEMA]]);
