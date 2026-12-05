/**
 * Stackra file contract:
 * Purpose: `ASSISTANT_CONFIG_SCHEMA`, the zod schema of `AssistantConfig`, one assistant on one surface of one
 *          product: `v: 1`, its `id` (`academorix.console`, `app.<slug>`), whether it is `enabled`, and its `public`
 *          and `server` halves.
 * Boundary: a zod constant, strict. It checks a complete configuration: the kit's defaults are data
 *           (`ASSISTANT_CONFIG_DEFAULTS` in the core entry) that a product's partial configuration is laid over before
 *           this check, and `effectiveConfig` narrows the result per organisation, tenant and person (ADR 0538
 *           decision 31). Storage and the editor come later.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 31); the approved kit plan, section 5.
 */
import { z } from "zod";

import { ASSISTANT_PUBLIC_CONFIG_SCHEMA } from "#contracts/config/assistant-public-config-schema.constant";
import { ASSISTANT_SERVER_CONFIG_SCHEMA } from "#contracts/config/assistant-server-config-schema.constant";

/** One assistant's whole configuration. */
export const ASSISTANT_CONFIG_SCHEMA = z.strictObject({
  v: z.literal(1),
  id: z
    .string()
    .max(100)
    .regex(/^[a-z][a-z0-9_-]*(?:\.[a-z0-9_-]+)*$/),
  enabled: z.boolean(),
  public: ASSISTANT_PUBLIC_CONFIG_SCHEMA,
  server: ASSISTANT_SERVER_CONFIG_SCHEMA,
});
