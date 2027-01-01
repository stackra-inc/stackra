/**
 * Stackra file contract:
 * Purpose: `STATIC_SITE_SETTINGS_SCHEMA`, the root runway's `targets["static-site"]` block: prerendered or static
 *          asset exports deployed to Cloudflare Workers static assets (default, ADR 0284) or Cloudflare Pages.
 * Boundary: internal; validation only.
 * Runtime: isomorphic
 * Governing contract: ADR 0284; ADR 0296; ADR 0352; ADR 0514.
 */
import { z } from "zod";

import { KEY_SCHEMA } from "#core/constants/key-schema.constant";
import { STATIC_SITE_FIELDS_SCHEMA } from "#core/constants/static-site-fields-schema.constant";

const WORKFLOWS_SCHEMA = z.record(
  z.string(),
  z.string().regex(/\.ya?ml$/, "Expected a workflow file name"),
);

/** The root runway's `targets["static-site"]` block. */
export const STATIC_SITE_SETTINGS_SCHEMA = STATIC_SITE_FIELDS_SCHEMA.extend({
  members: z.record(KEY_SCHEMA, STATIC_SITE_FIELDS_SCHEMA).optional(),
  workflows: WORKFLOWS_SCHEMA.optional(),
});
