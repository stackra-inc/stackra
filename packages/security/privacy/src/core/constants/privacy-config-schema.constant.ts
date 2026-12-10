/**
 * Stackra file contract:
 * Purpose: `PRIVACY_CONFIG_SCHEMA`, the shipped `PrivacyConfig$`: the store driver, how many hours an export link
 *          and its file live (24 by default, 72 at most: ADR 0189 decision 1 as amended 2026-12-09, STA-3977 F7), and
 *          the folder exports are written to (each tenant's exports under `<folder>/<tenant id>/`).
 * Boundary: a zod object with every default, so the configuration builds from nothing; `PrivacyOptions` registers it.
 * Runtime: isomorphic
 * Governing contract: ADR 0189 (decision 1 as amended 2026-12-09: a signed zip for 24 hours); ADR 0146 as amended;
 *                     STA-1375; STA-3977 (F7).
 */
import { z } from "zod";

import { PERSONAL_DATA_STORE_DRIVERS } from "#core/constants/personal-data-store-drivers.constant";

/** The shipped `PrivacyConfig$`. */
export const PRIVACY_CONFIG_SCHEMA = z.object({
  store: z.enum(PERSONAL_DATA_STORE_DRIVERS).default("repository"),
  // a DSAR zip holds everything about a person, so its link is short-lived: a day by default, three at most
  exportTtlHours: z.number().int().min(1).max(72).default(24),
  exportFolder: z
    .string()
    .regex(/^[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/)
    .default("privacy/exports"),
});
