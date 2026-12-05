/**
 * Stackra file contract:
 * Purpose: `ASSISTANT_CHUNK_FAMILIES`, each AI SDK 7 UI message stream chunk type the kit accepts, mapped to the
 *          `AssistantPartType` it builds (`text-delta` builds a `text` part, `tool-output-available` a `tool-*` part).
 *          The framing chunks that build no part are `ASSISTANT_FRAME_CHUNKS`.
 * Boundary: data only, frozen. A chunk type outside both lists is refused by the envelope schema, so the server must
 *           filter or map anything else before it is sent (a product's own data part travels inside `data-blocks`,
 *           never as its own `data-<name>` chunk). The contract test pins every key against `UIMessageChunk["type"]`.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 10 and 22).
 */
import type { AssistantPartType } from "#contracts/wire/assistant-part-type.enum";

/** Every accepted chunk type and the part type it builds. */
export const ASSISTANT_CHUNK_FAMILIES = Object.freeze({
  "text-start": "text",
  "text-delta": "text",
  "text-end": "text",
  "reasoning-start": "reasoning",
  "reasoning-delta": "reasoning",
  "reasoning-end": "reasoning",
  "source-url": "source-url",
  "source-document": "source-document",
  file: "file",
  "tool-input-start": "tool-*",
  "tool-input-delta": "tool-*",
  "tool-input-available": "tool-*",
  "tool-input-error": "tool-*",
  "tool-output-available": "tool-*",
  "tool-output-error": "tool-*",
  "tool-output-denied": "tool-*",
  "tool-approval-request": "tool-approval-request",
  "start-step": "step-start",
  "finish-step": "step-start",
  finish: "finish",
  error: "error",
  "data-blocks": "data-blocks",
  "data-ask": "data-ask",
  "data-scope": "data-scope",
  "data-run-event": "data-run-event",
} as const satisfies Readonly<Record<string, AssistantPartType>>);
