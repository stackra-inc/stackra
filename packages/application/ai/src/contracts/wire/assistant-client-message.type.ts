/**
 * Stackra file contract:
 * Purpose: `AssistantClientMessage`, every message a client sends on the assistant envelope: `hello`, `send`,
 *          `decide`, `reply`, `stop` and `ping`.
 * Boundary: a type only, inferred from `ASSISTANT_CLIENT_MESSAGE_SCHEMA`, so the schema is the one source of the
 *           shape.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 11).
 */
import type { z } from "zod";

import type { ASSISTANT_CLIENT_MESSAGE_SCHEMA } from "#contracts/wire/assistant-client-message-schema.constant";

/** Every client message. */
export type AssistantClientMessage = z.infer<typeof ASSISTANT_CLIENT_MESSAGE_SCHEMA>;
