/**
 * Stackra file contract:
 * Purpose: `StaticSiteSettings`, the parsed `targets["static-site"]` block inferred from `STATIC_SITE_SETTINGS_SCHEMA`.
 * Boundary: type-only.
 * Runtime: isomorphic
 * Governing contract: ADR 0284; ADR 0296; ADR 0514.
 */
import type { z } from "zod";

import type { STATIC_SITE_SETTINGS_SCHEMA } from "#core/constants/static-site-settings-schema.constant";

/** The parsed `targets["static-site"]` block. */
export type StaticSiteSettings = z.infer<typeof STATIC_SITE_SETTINGS_SCHEMA>;
