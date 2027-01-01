/**
 * Stackra file contract:
 * Purpose: `StaticSiteMemberSettings`, one static site's settings inferred from `STATIC_SITE_FIELDS_SCHEMA`.
 * Boundary: type-only.
 * Runtime: isomorphic
 * Governing contract: ADR 0284; ADR 0296; ADR 0514.
 */
import type { z } from "zod";

import type { STATIC_SITE_FIELDS_SCHEMA } from "#core/constants/static-site-fields-schema.constant";

/** One static site's settings (either target root or a named member). */
export type StaticSiteMemberSettings = z.infer<typeof STATIC_SITE_FIELDS_SCHEMA>;
