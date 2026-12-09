/**
 * Stackra file contract:
 * Purpose: `CORS_CONFIG_SCHEMA`, the zod schema this package ships for `CorsConfig` (exported as `CorsConfig$`): the
 *          origins a browser may call the API from, the methods and request headers a preflight allows (`x-scope-path`
 *          among them, so a console on another origin can choose its scope, STA-3274), the response headers a page
 *          may read (`stackra-scope`, where a served call ran), whether credentials (the BFF cookie) travel, and how
 *          long a preflight answer is cached, and the running environment. A deployed environment
 *          (`isDeployedEnvironment` of @stackra/config: `preview`, `staging`, `production`) refuses an origin that is
 *          plain `http:` or a loopback host (`localhost`, `127.0.0.0/8`, `[::1]`), so `buildConfig` (and with it boot)
 *          fails with `ConfigInvalidError` naming the field, its position and the value to set (STA-3919).
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *          full defaults. An origin is `scheme://host[:port]` with no path, so a typo cannot widen the list; there is
 *          no wildcard. The defaults equal `CorsOptions`' initializers (tested). `environment` is the closed
 *          `StackraEnvironment` list and comes only from `STACKRA_ENVIRONMENT` in the runtime (the one reader,
 *          STA-2844): a runway value or a test value cannot set it. The refusal is a refinement of the object, so
 *          `.shape` stays readable, and it has no override: credentials default to on, and a local origin copied
 *          into a runway file would get credentialed CORS. Dev and test keep `http://localhost:5173`.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: a package ships its own `X$`); ADR 0437 (server-check order); ADR 0237
 *                     (layer 2, CORS; note of 2026-12-09: a deployed config refuses http and loopback origins);
 *                     ADR 0327 (note of 2026-12-05: `X-Scope-Path` is grant-checked, `Stackra-Scope` names the served
 *                     scope); ADR 0296 (amendment 2026-11-26); STA-2844; STA-3919.
 */
import { isDeployedEnvironment, StackraEnvironment } from "@stackra/config";
import { z } from "zod";

import { isLoopbackHost } from "#core/functions/is-loopback-host.function";

// shortcut: authored until gen compiles this package's CorsOptions into #stackra/schemas; replace with STA-339.
/** The shipped `CorsConfig$`. */
export const CORS_CONFIG_SCHEMA = z
  .object({
    allowedOrigins: z.array(z.string().regex(/^https?:\/\/[^/\s]+$/)).default([]),
    allowedMethods: z
      .array(z.string().regex(/^[A-Z]+$/))
      .default(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"]),
    allowedHeaders: z
      .array(z.string().regex(/^[a-z0-9-]+$/))
      .default(["content-type", "authorization", "x-stackra-csrf", "x-scope-path"]),
    exposedHeaders: z.array(z.string().regex(/^[a-z0-9-]+$/)).default(["stackra-scope"]),
    allowCredentials: z.boolean().default(true),
    maxAgeSeconds: z.number().int().min(0).max(86_400).default(600),
    // the one closed list (@stackra/config): a typo fails config, never runs as dev
    environment: z
      .enum(Object.values(StackraEnvironment) as [StackraEnvironment, ...StackraEnvironment[]])
      .default(StackraEnvironment.Dev),
  })
  .superRefine((value, context) => {
    if (!isDeployedEnvironment(value.environment)) return;
    value.allowedOrigins.forEach((origin, index) => {
      // a malformed origin is the field's own regex issue; this step judges well-formed ones only
      if (!URL.canParse(origin)) return;
      const { protocol, hostname } = new URL(origin);
      const problems = [
        protocol === "http:" ? "is plain http" : undefined,
        isLoopbackHost(hostname) ? "is a loopback host" : undefined,
      ].filter((problem) => problem !== undefined);
      if (problems.length === 0) return;
      context.addIssue({
        code: "custom",
        path: ["allowedOrigins", index],
        message:
          `origin ${index + 1} of allowedOrigins ${problems.join(" and ")}, and credentials are on by ` +
          `default, so ${value.environment} refuses it: list the https origin of the deployed app, never a ` +
          `local or http one (runway config.app.cors.allowedOrigins, or STACKRA_CORS_ALLOWED_ORIGINS)`,
      });
    });
  });
