/**
 * Stackra file contract:
 * Purpose: `STATIC_SITE_FIELDS_SCHEMA`, the shared field schema for a single static site (`targets["static-site"]`
 *          root or member, and `targets.fumadocs`).
 * Boundary: internal; validation only.
 * Runtime: isomorphic
 * Governing contract: ADR 0284; ADR 0296; ADR 0514; ADR 0305.
 */
import { z } from "zod";

import { COMPATIBILITY_DATE_SCHEMA } from "#core/constants/compatibility-date-schema.constant";

const RELATIVE_PATH_SCHEMA = z
  .string()
  .regex(
    /^(?!\/)(?!.*(^|\/)\.\.(\/|$))[A-Za-z0-9._/-]+$/,
    "Expected a relative path below the repository root",
  );

const SITE_NAME_SCHEMA = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]*$/, "Expected a lowercase DNS-safe site name");

const DOMAIN_SCHEMA = z
  .string()
  .regex(/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/, "Expected a hostname (e.g. docs.example.com)");

/** Shared static-site fields used both at target root and per member. */
export const STATIC_SITE_FIELDS_SCHEMA = z.strictObject({
  path: RELATIVE_PATH_SCHEMA.optional(),
  name: SITE_NAME_SCHEMA.optional(),
  build: z.string().min(1).optional(),
  outputDir: RELATIVE_PATH_SCHEMA.optional(),
  notFound: z.enum(["404-page", "single-page-application", "none"]).optional(),
  htmlHandling: z
    .enum(["auto-trailing-slash", "force-trailing-slash", "drop-trailing-slash", "none"])
    .optional(),
  domain: DOMAIN_SCHEMA.optional(),
  routes: z.array(z.string().min(1)).optional(),
  compatibilityDate: COMPATIBILITY_DATE_SCHEMA.optional(),
  workersDev: z.boolean().optional(),
  previewUrls: z.boolean().optional(),
  deployOn: z.enum(["pull-request", "merge-to-main", "promote"]).optional(),
  checks: z.array(z.string().min(1)).optional(),
  provider: z.enum(["cloudflare-workers", "cloudflare-pages"]).optional(),
  smoke: z.strictObject({ pages: z.string().min(1) }).optional(),
});
