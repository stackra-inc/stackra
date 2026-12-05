/**
 * Stackra file contract:
 * Purpose: `AssistantServerMessage`, every message the server sends on the assistant envelope: `chunk` (with `seq`,
 *          `runId` and an AI SDK `UIMessageChunk`), `state` (with `seq` and the run state), `refused` and `pong`.
 * Boundary: a type only, inferred from `ASSISTANT_SERVER_MESSAGE_SCHEMA`, except that `chunk` is typed as the AI SDK's
 *           own `UIMessageChunk` (a type import of `ai`): the schema checks only the chunk's type name and the kit's
 *           data parts, so the AI SDK type is the truer one.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 10, 11 and 12).
 */
import type { UIMessageChunk } from "ai";
import type { z } from "zod";

import type { ASSISTANT_SERVER_MESSAGE_SCHEMA } from "#contracts/wire/assistant-server-message-schema.constant";

/** The schema's own messages. */
type Parsed = z.infer<typeof ASSISTANT_SERVER_MESSAGE_SCHEMA>;

/** Every server message. */
export type AssistantServerMessage =
  | (Omit<Extract<Parsed, { type: "chunk" }>, "chunk"> & { readonly chunk: UIMessageChunk })
  | Exclude<Parsed, { type: "chunk" }>;
