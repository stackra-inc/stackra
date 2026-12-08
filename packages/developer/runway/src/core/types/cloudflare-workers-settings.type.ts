/**
 * Stackra file contract:
 * Purpose: `CloudflareWorkersSettings`, the parsed `targets.cloudflare-workers` block: the type of
 *          `CLOUDFLARE_WORKERS_SETTINGS_SCHEMA` after its defaults (its members, `defaults` and `gateway`).
 * Boundary: a type only, derived from the schema.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (decision 1); ADR 0542 (amendment of 2026-12-09); STA-3827.
 */
import type { z } from "zod";

import type { CLOUDFLARE_WORKERS_SETTINGS_SCHEMA } from "#core/constants/cloudflare-workers-settings-schema.constant";

/** The parsed Workers target block. */
export type CloudflareWorkersSettings = z.output<typeof CLOUDFLARE_WORKERS_SETTINGS_SCHEMA>;
