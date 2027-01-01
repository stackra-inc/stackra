/**
 * Stackra file contract:
 * Purpose: `FUMADOCS_SETTINGS_SCHEMA`, the root runway's `targets.fumadocs` block (replaces the retired `mintlify`
 *          target, ADR 0514): a Fumadocs documentation site deployed via Runway's `static-site` target.
 * Boundary: internal; validation only.
 * Runtime: isomorphic
 * Governing contract: ADR 0514; ADR 0284; ADR 0296.
 */
import { z } from "zod";

import { STATIC_SITE_FIELDS_SCHEMA } from "#core/constants/static-site-fields-schema.constant";

const WORKFLOWS_SCHEMA = z.record(
  z.string(),
  z.string().regex(/\.ya?ml$/, "Expected a workflow file name"),
);

/** The root runway's `targets.fumadocs` block. */
export const FUMADOCS_SETTINGS_SCHEMA = STATIC_SITE_FIELDS_SCHEMA.extend({
  workflows: WORKFLOWS_SCHEMA.optional(),
});
