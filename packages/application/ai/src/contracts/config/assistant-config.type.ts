/**
 * Stackra file contract:
 * Purpose: `AssistantConfig`, one assistant's whole configuration: `v`, `id`, `enabled`, `public` and `server`.
 * Boundary: a type only, inferred from `ASSISTANT_CONFIG_SCHEMA`, so the schema is the one source of the shape.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 31); the approved kit plan, section 5.
 */
import type { z } from "zod";

import type { ASSISTANT_CONFIG_SCHEMA } from "#contracts/config/assistant-config-schema.constant";

/** One assistant's whole configuration. */
export type AssistantConfig = z.infer<typeof ASSISTANT_CONFIG_SCHEMA>;
