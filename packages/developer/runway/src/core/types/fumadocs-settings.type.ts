/**
 * Stackra file contract:
 * Purpose: TypeScript type for `targets.fumadocs`, inferred from `FUMADOCS_SETTINGS_SCHEMA`.
 * Boundary: type-only; no runtime code.
 * Runtime: isomorphic
 * Governing contract: ADR 0514; ADR 0296.
 */
import type { z } from "zod";

import type { FUMADOCS_SETTINGS_SCHEMA } from "#core/constants/fumadocs-settings-schema.constant";

/** The parsed `targets.fumadocs` block. */
export type FumadocsSettings = z.infer<typeof FUMADOCS_SETTINGS_SCHEMA>;
