/**
 * Stackra file contract:
 * Purpose: `AssistantServerConfig`, the server half of the assistant's configuration, the part that never leaves the server.
 * Boundary: a type only, inferred from `ASSISTANT_SERVER_CONFIG_SCHEMA`, so the schema is the one source of the shape.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 31); the approved kit plan, section 5.
 */
import type { z } from "zod";

import type { ASSISTANT_SERVER_CONFIG_SCHEMA } from "#contracts/config/assistant-server-config-schema.constant";

/** The server half. */
export type AssistantServerConfig = z.infer<typeof ASSISTANT_SERVER_CONFIG_SCHEMA>;
