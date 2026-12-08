/**
 * Stackra file contract:
 * Purpose: `CloudflareWfpSettings`, the parsed `targets.cloudflare-wfp` block: the output type of
 *          `CLOUDFLARE_WFP_SETTINGS_SCHEMA`, defaults filled.
 * Boundary: a type only, derived from the schema so the two never drift.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-08).
 */
import type { z } from "zod";

import type { CLOUDFLARE_WFP_SETTINGS_SCHEMA } from "#core/constants/cloudflare-wfp-settings-schema.constant";

/** The parsed settings of the Workers for Platforms destination. */
export type CloudflareWfpSettings = z.output<typeof CLOUDFLARE_WFP_SETTINGS_SCHEMA>;
