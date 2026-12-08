/**
 * Stackra file contract:
 * Purpose: `BYPASS_IMPORTS`, the Stackra-owned list of modules that app code (an app's `apps/` and `services/`) may not
 *          import directly, each with what to use instead: the HTTP frameworks, the ORMs and database clients, the auth
 *          libraries, raw HeroUI, and the vendor SDKs Stackra wraps behind a port. A Stackra package imports them in
 *          its drivers; an app that imports them goes around the framework's tenancy, audit, settings and drivers.
 * Boundary: data only. Stackra owns the list, not the app: an app cannot shorten it in its own config. The one way out
 *           is a reviewed line comment, `stackra-allow-bypass: <reason>`, on the import line or the line above it,
 *           which `bypassImportFindings` honours and which a reviewer sees in the diff.
 * Runtime: node
 * Governing contract: ADR 0142 (vendors sit behind ports and drivers); ADR 0282 (decision 3); STA-3633 (S10).
 */
import type { BypassImport } from "#node/types/bypass-import.type";

/** Every module an app reaches only through Stackra, in the order the finding lists them. */
export const BYPASS_IMPORTS: readonly BypassImport[] = [
  // HTTP servers and routers: routes are Stackra actions and queries on the member's HTTP surface.
  { module: "hono", use: "Stackra actions and queries (the member's HTTP surface is generated)" },
  {
    module: "express",
    use: "Stackra actions and queries (the member's HTTP surface is generated)",
  },
  {
    module: "fastify",
    use: "Stackra actions and queries (the member's HTTP surface is generated)",
  },
  { module: "koa", use: "Stackra actions and queries (the member's HTTP surface is generated)" },
  { module: "@hono/", use: "Stackra actions and queries (the member's HTTP surface is generated)" },
  // ORMs and database clients: models, migrations and queries go through @stackra/model and @stackra/database.
  { module: "drizzle-orm", use: "@stackra/model and @stackra/database" },
  { module: "drizzle-kit", use: "@stackra/database migrations (`stackra gen`)" },
  { module: "prisma", use: "@stackra/model and @stackra/database" },
  { module: "@prisma/", use: "@stackra/model and @stackra/database" },
  { module: "kysely", use: "@stackra/model and @stackra/database" },
  { module: "typeorm", use: "@stackra/model and @stackra/database" },
  { module: "mongoose", use: "@stackra/model and @stackra/database" },
  { module: "pg", use: "@stackra/database (its `Database` port)" },
  { module: "postgres", use: "@stackra/database (its `Database` port)" },
  { module: "mysql2", use: "@stackra/database (its `Database` port)" },
  { module: "ioredis", use: "@stackra/cache, @stackra/queue or @stackra/locking" },
  { module: "redis", use: "@stackra/cache, @stackra/queue or @stackra/locking" },
  { module: "iovalkey", use: "@stackra/cache, @stackra/queue or @stackra/locking" },
  // Auth libraries: sign-in, sessions and tokens are @stackra/identity's.
  { module: "better-auth", use: "@stackra/identity" },
  { module: "next-auth", use: "@stackra/identity" },
  { module: "@auth/", use: "@stackra/identity" },
  { module: "passport", use: "@stackra/identity" },
  { module: "jsonwebtoken", use: "@stackra/identity" },
  // Raw HeroUI: screens use the Stackra component library, which wraps it with the tokens, RTL and Arabic rules.
  { module: "@heroui/", use: "@stackra/ui (its React and React Native components)" },
  { module: "@heroui-pro/", use: "@stackra/ui (its React and React Native components)" },
  // Vendor SDKs Stackra wraps behind a port: the app binds a driver in config instead.
  {
    module: "@aws-sdk/",
    use: "the Stackra port of that service (storage, queue, notifications, …)",
  },
  {
    module: "@google-cloud/",
    use: "the Stackra port of that service (storage, queue, notifications, …)",
  },
  { module: "@azure/", use: "the Stackra port of that service (storage, queue, notifications, …)" },
  { module: "stripe", use: "@stackra/payments" },
  { module: "@paypal/", use: "@stackra/payments" },
  { module: "resend", use: "@stackra/notifications (its email channel)" },
  { module: "@sendgrid/", use: "@stackra/notifications (its email channel)" },
  { module: "nodemailer", use: "@stackra/notifications (its email channel)" },
  { module: "twilio", use: "@stackra/notifications (its SMS channel)" },
  { module: "firebase", use: "@stackra/notifications and @stackra/identity" },
  { module: "firebase-admin", use: "@stackra/notifications and @stackra/identity" },
  { module: "@supabase/", use: "@stackra/database, @stackra/identity and @stackra/storage" },
  { module: "openai", use: "@stackra/ai" },
  { module: "@anthropic-ai/", use: "@stackra/ai" },
  { module: "@google/genai", use: "@stackra/ai" },
  { module: "@mistralai/", use: "@stackra/ai" },
  { module: "ai", use: "@stackra/ai" },
  { module: "@ai-sdk/", use: "@stackra/ai" },
  { module: "algoliasearch", use: "@stackra/search" },
  { module: "meilisearch", use: "@stackra/search" },
  { module: "@elastic/", use: "@stackra/search" },
  {
    module: "@sentry/",
    use: "@stackra/logger and @stackra/errors (error reporting goes through their drivers)",
  },
  { module: "posthog-js", use: "@stackra/analytics" },
  { module: "posthog-node", use: "@stackra/analytics" },
  { module: "@daytonaio/", use: "@stackra/sandbox (the `SandboxHost` port)" },
  { module: "@cloudflare/sandbox", use: "@stackra/sandbox (the `SandboxHost` port)" },
];
