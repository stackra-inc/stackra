/**
 * Stackra file contract:
 * Purpose: `AssistantPublicConfig`, the public half of the assistant's configuration, the part the client receives.
 * Boundary: a type only, inferred from `ASSISTANT_PUBLIC_CONFIG_SCHEMA`, so the schema is the one source of the shape.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 31); the approved kit plan, section 5.
 */
import type { z } from "zod";

import type { ASSISTANT_PUBLIC_CONFIG_SCHEMA } from "#contracts/config/assistant-public-config-schema.constant";

/** The public half. */
export type AssistantPublicConfig = z.infer<typeof ASSISTANT_PUBLIC_CONFIG_SCHEMA>;
